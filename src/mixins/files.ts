import axios, { type AxiosRequestConfig, type AxiosProgressEvent } from 'axios'
import { consola } from 'consola'
import { v4 as uuidv4 } from 'uuid'
import Vue from 'vue'
import { Component } from 'vue-property-decorator'
import { SocketActions } from '@/api/socketActions'
import { EventBus } from '@/eventBus'
import type { AppUser } from '@/store/auth/types'
import type { AppFile, FileUpload, AppFileThumbnail, FileDownload } from '@/store/files/types'
import type { FileWithPath } from '@/types'
import downloadUrl from '@/util/download-url'

// One prompt at a time, however many requests fail together
let authProxyPromptOpen = false

type AxiosRequestConfigForReturnType<T = unknown, D = unknown> = AxiosRequestConfig<D> &
  (T extends string
    ? { responseType?: 'text' | 'json' }
    : T extends ArrayBuffer
      ? { responseType: 'arraybuffer' }
      : T extends Blob
        ? { responseType: 'blob' }
        : T extends FormData
          ? { responseType: 'formdata' }
          : unknown)

@Component
export default class FilesMixin extends Vue {
  get apiUrl(): string {
    return this.$typedState.config.apiUrl
  }

  get isTrustedUser(): boolean {
    const currentUser: AppUser | null = this.$typedState.auth.currentUser

    return currentUser?.username === '_TRUSTED_USER_'
  }

  getThumbUrl(file: AppFile, root: string, path: string, large: boolean, date?: number) {
    const thumb = this.getThumb(file, root, path, large, date)

    return thumb?.url ?? ''
  }

  getThumb(
    file: AppFile,
    root: string,
    path: string,
    large = true,
    date?: number
  ): AppFileThumbnail | undefined {
    if (file.thumbnails?.length) {
      const thumb = file.thumbnails.reduce((a, b) => (a.size > b.size === large ? a : b))

      if (thumb.relative_path) {
        const filepath = path ? `${root}/${path}` : root

        return {
          ...thumb,
          url: this.createFileUrl(thumb.relative_path, filepath, date)
        }
      }
    }
  }

  /**
   * Builds a download URL for a gcode file, for the gcode-viewer worker to
   * stream and parse without buffering the whole file in memory. Prompts
   * the user for confirmation if the file exceeds 100 MB.
   */
  async getGcodePreviewUrl(file: AppFile): Promise<string | undefined> {
    const sizeInMB = file.size / 1024 / 1024

    const result =
      sizeInMB < 100 ||
      (await this.$confirm({
        title: this.$tc('app.general.title.gcode_preview'),
        message: this.$t('app.gcode.msg.confirm', {
          filename: file.filename,
          size: this.$filters.getReadableFileSizeString(file.size)
        }).toString()
      }))

    if (result) {
      const path = file.path ? `gcodes/${file.path}` : 'gcodes'

      return await this.createFileUrlWithToken(file.filename, path)
    }
  }

  /**
   * Will retrieve a file blob for independent processing.
   * @param filename The filename to retrieve
   * @param path The path to the file
   */
  async getFile<T = unknown>(
    filename: string,
    path: string,
    size = 0,
    options?: AxiosRequestConfigForReturnType<T>
  ) {
    const currentDownload: FileDownload | null = this.$typedState.files.download

    if (currentDownload) {
      currentDownload.abortController.abort()

      this.$typedDispatch('files/removeFileDownload', currentDownload.uid)
    }

    // Sort out the filepath
    const filepath = path ? `${path}/${filename}` : filename
    const uid = uuidv4()

    try {
      const abortController = new AbortController()

      // Add an entry to vuex indicating we're downloading a file.
      this.$typedDispatch('files/updateFileDownload', {
        uid,
        filepath,
        size,
        loaded: 0,
        percent: 0,
        speed: 0,
        abortController
      })

      const response = await this.serverFilesGet<T>(filepath, {
        ...(options ?? ({} as AxiosRequestConfigForReturnType<T>)),
        signal: abortController.signal,
        onDownloadProgress: (event: AxiosProgressEvent) => {
          if (abortController.signal.aborted) {
            return
          }

          const progress = event.progress ?? (size > 0 ? event.loaded / size : 0)

          const payload: any = {
            uid,
            loaded: event.loaded,
            percent: Math.round(progress * 100),
            speed: event.rate ?? 0
          }

          if (event.total) {
            size = payload.size = event.total
          }

          this.$typedDispatch('files/updateFileDownload', payload)
        }
      })

      abortController.abort()

      return response
    } finally {
      this.$typedDispatch('files/removeFileDownload', uid)
    }
  }

  /**
   * Will download a file by filepath via a standard browser link.
   * @param filename The filename to retrieve.
   * @param path The path to the file.
   */
  async downloadFile(filename: string, path: string) {
    // Grab a oneshot.
    const url = await this.createFileUrlWithToken(filename, path)

    downloadUrl(filename, url)
  }

  /**
   * Creates a url for a file by filepath.
   * Implements a oneshot.
   * @param filename The filename.
   * @param path The path to the file.
   * @returns The url for the requested file
   */
  createFileUrl(filename: string, path: string, date?: number) {
    const filepath = path ? `${path}/${filename}` : filename

    const encodedFilepath = filepath.replace(/[^/]+/g, match => encodeURIComponent(match))

    return `${this.apiUrl}/server/files/${encodedFilepath}?date=${date || Date.now()}`
  }

  async createFileUrlWithToken(filename: string, path: string, date?: number) {
    const url = this.createFileUrl(filename, path, date)

    return this.isTrustedUser ? url : `${url}&token=${await SocketActions.accessOneshotToken()}`
  }

  /**
   * Uploads a single file via moonraker.
   * @param file The file object. Contains the filename.
   * @param path The path we're uploading to.
   * @param root The root we're downloading from.
   * @param andPrint If we should attempt to print this file or not.
   * @param options Axios request options
   * @returns The response, or `undefined` if the upload failed or was cancelled.
   * Failures are logged and reported to the user here.
   */
  async uploadFile(
    file: File,
    path: string,
    root: string,
    andPrint: boolean,
    uid?: string,
    options?: AxiosRequestConfig
  ) {
    const filepath = path ? `${path}/${file.name}` : file.name
    uid = uid || uuidv4()

    try {
      const abortController = new AbortController()

      this.$typedDispatch('files/updateFileUpload', {
        uid,
        filepath,
        size: file.size,
        loaded: 0,
        percent: 0,
        speed: 0,
        cancelled: false,
        complete: false,
        abortController
      } satisfies FileUpload)

      const response = await this.serverFilesUploadPost(file, path, root, andPrint, {
        ...options,
        signal: abortController.signal,
        onUploadProgress: (event: AxiosProgressEvent) => {
          if (abortController.signal.aborted) {
            return
          }

          this.$typedDispatch('files/updateFileUpload', {
            uid,
            loaded: event.loaded,
            percent: event.progress ? Math.round(event.progress * 100) : 0,
            speed: event.rate ?? 0
          })
        }
      })

      abortController.abort()

      return response
    } catch (error: unknown) {
      if (!axios.isCancel(error)) {
        consola.error(`[FileUpload] ${filepath}`, error)

        EventBus.$emit(this.$t('app.file_system.msg.upload_failed', { filepath }).toString(), {
          type: 'error'
        })
      }
    } finally {
      this.$typedDispatch('files/removeFileUpload', uid)
    }
  }

  // Upload some files.
  async uploadFiles(
    files: FileList | File[] | FileWithPath[],
    path: string,
    root: string,
    andPrint: boolean
  ) {
    // For each file, adds the associated state.
    const fileUploads = [...files].map(file => {
      const uid = uuidv4()
      const [fullPath, fileObject] =
        'path' in file ? [[path, file.path].filter(Boolean).join('/'), file.file] : [path, file]

      const filepath = fullPath ? `${fullPath}/${fileObject.name}` : fileObject.name

      this.$typedDispatch('files/updateFileUpload', {
        uid,
        filepath,
        size: fileObject.size,
        loaded: 0,
        percent: 0,
        speed: 0,
        cancelled: false,
        complete: false
      })

      return {
        uid,
        fullPath,
        fileObject
      }
    })

    if (fileUploads.length > 1) {
      andPrint = false
    }

    // Async uploads cause issues in moonraker / klipper.
    // So instead, upload sequentially waiting for moonraker to finish
    // processing of each file.
    for (const fileUpload of fileUploads) {
      const currentUploads: FileUpload[] = this.$typedState.files.uploads

      const fileState = currentUploads.find(u => u.uid === fileUpload.uid)

      if (fileState && !fileState?.cancelled) {
        await this.uploadFile(
          fileUpload.fileObject,
          fileUpload.fullPath,
          root,
          andPrint,
          fileUpload.uid
        )
      } else {
        this.$typedDispatch('files/removeFileUpload', fileUpload.uid)
      }
    }
  }

  async serverFilesGet<T = unknown>(
    filepath: string,
    options?: AxiosRequestConfigForReturnType<T>
  ) {
    const fileUrl = await this.createFileUrlWithToken(filepath, '')

    try {
      return await axios.get<T>(fileUrl, options)
    } catch (error: unknown) {
      if (!axios.isCancel(error)) {
        this.promptAuthProxyLogin().catch(() => {})
      }

      throw error
    }
  }

  async serverFilesUploadPost(
    file: File,
    path: string,
    root: string,
    print?: boolean,
    options?: AxiosRequestConfig
  ) {
    const formData = new FormData()

    formData.append('file', file, file.name)
    formData.append('path', path)
    formData.append('root', root)
    if (print) {
      formData.append('print', 'true')
    }

    const token = this.isTrustedUser ? null : await SocketActions.accessOneshotToken()

    try {
      return await axios.postForm<Moonraker.Files.UploadResponse>(
        `${this.apiUrl}/server/files/upload${token ? `?token=${token}` : ''}`,
        formData,
        options
      )
    } catch (error: unknown) {
      if (!axios.isCancel(error)) {
        this.promptAuthProxyLogin().catch(() => {})
      }

      throw error
    }
  }

  /**
   * Uploads and downloads go over HTTP, which an auth proxy (Authelia, Cloudflare Access, ...)
   * refuses once its session expires, even while the socket stays open. When that is why a request
   * failed, offer to reload so the proxy can show its login; never reload unasked, as that could
   * lose work in progress (e.g. the file editor's unsaved changes).
   */
  async promptAuthProxyLogin() {
    if (authProxyPromptOpen) return

    authProxyPromptOpen = true

    try {
      if (!(await this.$socket.isAuthProxyLoginRequired())) return

      const result = await this.$confirm({
        message: this.$tc('app.socket.msg.auth_proxy_login'),
        type: 'error',
        buttons: [
          { text: this.$tc('app.general.btn.cancel') },
          { text: this.$tc('app.general.btn.socket_reauthenticate'), value: true }
        ]
      })

      if (result) {
        window.location.reload()
      }
    } finally {
      authProxyPromptOpen = false
    }
  }
}

import Vue from 'vue'
import type { GetterTree } from 'vuex'
import { SupportedImageFormats, SupportedMarkdownFormats, SupportedVideoFormats } from '@/globals'
import type { HistoryItem } from '../history/types'
import type { RootState } from '../types'
import {
  DEFAULT_GCODES_ACCEPTS,
  getTimelapseThumbnailFiles,
  toAppDirectoryEntry,
  toAppFileEntry
} from './helpers'
import type {
  AppDiskUsage,
  AppFile,
  AppFileWithMeta,
  FileBrowserEntry,
  FilesState,
  RootProperties
} from './types'

export const getters = {
  /**
   * Returns a directory of files and sub-directories.
   */
  getDirectory: (state, getters, rootState, rootGetters) => (path: string) => {
    const pathContent = state.pathContent[path]

    if (pathContent && pathContent.partial !== true) {
      const items: FileBrowserEntry[] = []

      const [root, ...restOfPath] = path.split('/')
      const pathFilename = restOfPath.join('/')
      const historyByIdMap: Map<string, HistoryItem> | undefined =
        rootGetters['history/getHistoryByIdMap']

      for (const dir of pathContent.dirs) {
        items.push(toAppDirectoryEntry(dir))
      }

      // If root is timelapse, then add thumbnails data to files
      const timelapseThumbnailFiles = getTimelapseThumbnailFiles(root, pathContent.files)

      for (const file of pathContent.files) {
        items.push(
          toAppFileEntry(
            file,
            pathFilename,
            historyByIdMap,
            timelapseThumbnailFiles,
            Vue.$filters.getStringArray
          )
        )
      }

      return items
    }
  },

  getRootFiles: state => (root: string) => {
    return state.rootFiles[root]
  },

  /**
   * Indicates if a root is available.
   */
  isRootAvailable: (state, getters, rootState) => (root: string) => {
    return rootState.server.info.registered_directories.includes(root)
  },

  /**
   * Returns the properties of a root.
   */
  getRootProperties:
    () =>
    (root: string): RootProperties => {
      const canView = [
        ...SupportedImageFormats,
        ...SupportedMarkdownFormats,
        ...SupportedVideoFormats
      ]

      switch (root) {
        case 'gcodes':
          return {
            readonly: false,
            accepts: DEFAULT_GCODES_ACCEPTS,
            canView,
            canConfigure: true,
            filterTypes: ['print_start_time', 'hidden_files', 'moonraker_temporary_upload_files']
          }
        case 'config':
          return {
            readonly: false,
            accepts: ['.conf', '.cfg', '.md', '.css', '.jpg', '.jpeg', '.png', '.gif'],
            canView,
            canConfigure: false,
            filterTypes: [
              'hidden_files',
              'klipper_backup_files',
              'moonraker_backup_files',
              'moonraker_temporary_upload_files',
              'crowsnest_backup_files'
            ]
          }
        case 'config_examples':
          return {
            readonly: true,
            accepts: [],
            canView,
            canConfigure: false,
            filterTypes: ['hidden_files']
          }
        case 'docs':
          return {
            readonly: true,
            accepts: [],
            canView,
            canConfigure: false,
            filterTypes: ['hidden_files']
          }
        case 'logs':
          return {
            readonly: true,
            accepts: [],
            canView,
            canConfigure: false,
            filterTypes: ['hidden_files', 'rolled_log_files']
          }
        case 'timelapse':
          return {
            readonly: false,
            accepts: [],
            canView,
            canConfigure: false,
            filterTypes: ['hidden_files', 'moonraker_temporary_upload_files']
          }
        default:
          return {
            readonly: true,
            accepts: [],
            canView: [],
            canConfigure: false,
            filterTypes: ['hidden_files']
          }
      }
    },

  /**
   * Returns a specific file.
   */
  getFile:
    (state, getters, rootState, rootGetters) =>
    (path: string, filename: string): AppFile | AppFileWithMeta | undefined => {
      const pathContent = state.pathContent[path]

      const file = pathContent?.files.find(file => file.filename === filename)

      if (pathContent && file) {
        const [root, ...restOfPath] = path.split('/')
        const pathFilename = restOfPath.join('/')
        const historyByIdMap: Map<string, HistoryItem> | undefined =
          rootGetters['history/getHistoryByIdMap']
        const timelapseThumbnailFiles = getTimelapseThumbnailFiles(root, pathContent.files)

        return toAppFileEntry(
          file,
          pathFilename,
          historyByIdMap,
          timelapseThumbnailFiles,
          Vue.$filters.getStringArray
        )
      }
    },

  /**
   * Gets the currently stored path for any given root.
   */
  getCurrentPathByRoot: state => (root: string) => {
    return state.currentPaths[root] ?? ''
  },

  getRootDetails:
    state =>
    (root: string): Moonraker.Files.RootInfoWithPath | undefined => {
      return state.roots?.find(rootInfo => rootInfo.name === root)
    },

  getDiskUsage:
    state =>
    (root: string): AppDiskUsage | undefined => {
      const diskUsage = state.diskUsage[root]

      if (diskUsage != null) {
        // 1073741824 = 1gb
        const lowOnSpace = diskUsage.free < Math.min(1073741824, diskUsage.total * 0.2)
        const usedPercent = Math.floor((diskUsage.used / diskUsage.total) * 100)

        return {
          ...diskUsage,
          usedPercent,
          lowOnSpace
        }
      }
    }
} satisfies GetterTree<FilesState, RootState>

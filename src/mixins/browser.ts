import { Vue, Component } from 'vue-property-decorator'

@Component
export default class BrowserMixin extends Vue {
  get isMobileViewport(): boolean {
    return this.$vuetify.breakpoint.mobile
  }

  get isMobileUserAgent(): boolean {
    const { userAgentData } = navigator

    if (
      userAgentData != null &&
      'mobile' in userAgentData &&
      typeof userAgentData.mobile === 'boolean'
    ) {
      return userAgentData.mobile
    }

    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    )
  }

  get isIOS(): boolean {
    return (
      ['iPad Simulator', 'iPhone Simulator', 'iPod Simulator', 'iPad', 'iPhone', 'iPod'].includes(
        navigator.platform
      ) ||
      (navigator.userAgent.includes('Mac') && 'ontouchend' in document)
    )
  }

  get isWebKitBrowser(): boolean {
    return navigator.vendor === 'Apple Computer, Inc.'
  }

  get isAppleDevice(): boolean {
    return /iPhone|iPad|iPod|Macintosh|MacIntel|MacPPC|Mac68K/.test(navigator.platform)
  }
}

declare module '@/uni_modules/civic-harmony-privacy' {
  export function civicHostedPrivacyStatus(): string
  export function civicHostedPrivacyUrl(): string
  export function civicWithdrawHostedPrivacy(): boolean
  export function civicRequestHostedPrivacy(): Promise<boolean>
}

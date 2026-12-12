<script setup lang="ts">
import { computed } from 'vue'
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileAppearanceMode from '@mobile-core/components/MobileAppearanceMode.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import type { MobileIconName } from '@mobile-core/icons'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
const props = defineProps<{ favoriteCount: number; recentCount: number; hasLocationLookup: boolean }>()
type View = 'favorites' | 'recent' | 'order' | 'location' | 'location-privacy'
const emit = defineEmits<{ open: [view: View] }>()
const entries = computed<readonly { key: View; id: string; title: string; icon: MobileIconName; count?: number }[]>(() => [
  { key: 'favorites', id: 'civic-saved-favorites', title: '常用机构', icon: 'heart', count: props.favoriteCount },
  { key: 'recent', id: 'civic-saved-recent', title: '最近浏览', icon: 'time', count: props.recentCount },
  { key: 'order', id: 'civic-order', title: '首页排序', icon: 'settings' },
  ...(props.hasLocationLookup ? [
    { key: 'location' as const, id: 'civic-saved-location', title: '位置设置', icon: 'location' as const },
    { key: 'location-privacy' as const, id: 'civic-location-privacy', title: '位置隐私', icon: 'shield' as const }
  ] : [])
])
</script>

<template>
  <view class="civic-frame civic-saved">
    <view id="civic-view-top-saved" class="civic-view-top" aria-hidden="true" />
    <text class="civic-saved-title" role="heading" aria-level="1">常用</text>
    <MobileAction v-for="entry in entries" :id="entry.id" :key="entry.key"
      class="mobile-directory-row civic-saved-entry" wrap @click="emit('open', entry.key)">
      <view class="mobile-directory-row__icon civic-saved-icon"><MobileIcon :name="entry.icon" size="20px" tone="accent" /></view>
      <text class="mobile-directory-row__title">{{ entry.title }}</text>
      <text v-if="entry.count" class="mobile-directory-row__meta">{{ entry.count }}</text>
      <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
    </MobileAction>
    <view class="civic-saved-appearance"><MobileAppearanceMode /></view>
    <slot name="hosted-privacy" />
  </view>
</template>

<style scoped lang="scss">
.civic-saved-appearance { margin-top: var(--mobile-directory-space-5); }
.civic-saved { width: 100%; min-width: 0; display: flex; flex-direction: column; }
.civic-saved-title { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-title, 24px); font-weight: 750; line-height: 1.3; margin-bottom: 12px; }
.civic-saved-entry.mobile-action { min-height: 54px; padding: 6px 4px; border-radius: 0; background-color: transparent; }
.civic-saved-icon { color: var(--mobile-workspace-accent); }
</style>

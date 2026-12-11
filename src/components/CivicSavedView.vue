<script setup lang="ts">
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileEmptyState from '@mobile-core/components/MobileEmptyState.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import type { MobileIconName } from '@mobile-core/icons'
import type { Channel } from '@/domain/channels'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
defineProps<{ recent: readonly Channel[]; hasLocationLookup: boolean; located: boolean; iconFor: (channel: Channel) => MobileIconName }>()
const emit = defineEmits<{ clear: []; 'open-channel': [channel: Channel, trigger: string]; order: []; location: []; 'location-privacy': [] }>()
</script>

<template>
  <view class="civic-frame civic-saved">
      <view id="civic-view-top-saved" class="civic-view-top" aria-hidden="true" />
      <text class="civic-saved-title" role="heading" aria-level="1">常用</text>
      <slot name="favorites" />
      <view class="civic-saved-history-head">
        <text class="civic-saved-heading" role="heading" aria-level="2">最近浏览</text>
        <MobileAction v-if="recent.length" id="civic-clear-history" class="civic-history-clear" variant="link"
          aria-label="清空浏览记录" @click="emit('clear')">清空记录</MobileAction>
      </view>
      <view v-if="recent.length" class="mobile-directory-history">
        <MobileAction v-for="item in recent" :id="'recent-' + item.id" :key="item.id" class="mobile-directory-row" wrap
          :aria-label="'再次查看' + item.name" @click="emit('open-channel', item, 'recent-' + item.id)">
          <view class="mobile-directory-row__icon" :class="'civic-tile-icon--' + item.group">
            <MobileIcon :name="iconFor(item)" size="19px" />
          </view>
          <text class="mobile-directory-row__title">{{ item.name }}</text>
          <text class="mobile-directory-row__meta civic-history-number">{{ item.phone || '官网' }}</text>
          <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
        </MobileAction>
      </view>
      <MobileEmptyState v-else icon="time" title="还没有浏览记录" description="从服务页打开的渠道会出现在这里。" />
      <MobileAction id="civic-order" class="mobile-directory-row civic-saved-order" wrap aria-label="自定义排序" @click="emit('order')">
        <view class="mobile-directory-row__icon civic-saved-order-icon"><MobileIcon name="settings" size="20px" /></view>
        <view class="civic-saved-order-label">
          <text class="mobile-directory-row__title">首页排序</text>
          <text class="civic-saved-meta">长按图标调整位置</text>
        </view>
        <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
      </MobileAction>
      <MobileAction v-if="hasLocationLookup" id="civic-saved-location" class="mobile-directory-row civic-saved-order" wrap
        @click="emit('location')">
        <view class="mobile-directory-row__icon civic-saved-order-icon"><MobileIcon name="location" size="20px" /></view>
        <view class="civic-saved-order-label">
          <text class="mobile-directory-row__title">位置设置</text>
          <text class="civic-saved-meta">{{ located ? '更换附近查询的地点' : '选择附近查询的地点' }}</text>
        </view>
        <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
      </MobileAction>

      <MobileAction v-if="hasLocationLookup" id="civic-location-privacy" class="mobile-directory-row civic-saved-order" wrap
        @click="emit('location-privacy')">
        <view class="mobile-directory-row__icon civic-saved-order-icon"><MobileIcon name="shield" size="20px" /></view>
        <view class="civic-saved-order-label">
          <text class="mobile-directory-row__title">位置隐私</text>
          <text class="civic-saved-meta">管理附近查询的位置授权</text>
        </view>
        <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
      </MobileAction>

      <slot name="hosted-privacy" />
    </view>
</template>

<style scoped lang="scss">
.civic-saved { width: 100%; min-width: 0; display: flex; flex-direction: column; }
.civic-saved-title { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-title, 24px); font-weight: 750; line-height: 1.3; margin-bottom: 12px; }
.civic-saved-order.mobile-action { min-height: 62px; padding: 8px 4px; border-radius: 0; background-color: transparent; }
.civic-saved-order-icon { color: var(--mobile-workspace-accent); }
.civic-saved-order-label { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.civic-saved-meta { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.45; }
.civic-saved-history-head { display: flex; flex-direction: row; align-items: center; justify-content: space-between; margin-top: 18px; min-height: 44px; }
.civic-saved-heading { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-heading, 16px); font-weight: 750; }
.civic-saved .mobile-directory-history { padding: 0; }
.civic-history-number { text-align: right; }
.civic-history-clear.mobile-action { min-height: 44px; padding: 0 4px; color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); }
.civic-tile-icon--emergency { color: var(--mobile-directory-danger); }
.civic-tile-icon--service { color: var(--mobile-directory-success); }
.civic-tile-icon--complaint { color: var(--mobile-directory-info); }
.civic-tile-icon--report { color: var(--mobile-directory-notice); }
.civic-tile-icon--petition { color: var(--mobile-directory-info); }
</style>

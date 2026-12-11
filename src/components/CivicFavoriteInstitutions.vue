<script setup lang="ts">
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileEmptyState from '@mobile-core/components/MobileEmptyState.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import type { FavoriteInstitution } from '@/domain/favorite-institutions'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
defineProps<{ items: readonly FavoriteInstitution[] }>()
const emit = defineEmits<{ dial: [phone: string]; remove: [id: string]; 'confirm-number': [id: string] }>()
function copySource(url: string) {
  uni.setClipboardData({ data: url, success: () => uni.showToast({ title: '来源链接已复制', icon: 'none' }),
    fail: () => uni.showToast({ title: '未能复制，请重试', icon: 'none' }) })
}
</script>

<template>
  <view class="civic-favorites">
    <MobileEmptyState v-if="!items.length" icon="heart" title="暂无常用机构" />
    <view v-for="item in items" :key="item.id" class="civic-favorite">
      <view class="civic-favorite__top">
        <text class="civic-favorite__name">{{ item.name }}</text>
        <MobileAction variant="link" tone="danger" class="civic-favorite__remove" :aria-label="'移除' + item.name" @click="emit('remove', item.id)">移除</MobileAction>
      </view>
      <text v-if="item.address" class="civic-favorites__meta">{{ item.address }}</text>
      <template v-if="item.pending">
        <text class="civic-favorite__notice" role="status">收录号码已变化，请先核对。</text>
        <text class="civic-favorites__meta">原号码：{{ item.phone }}</text>
        <text class="civic-favorite__new">新号码：{{ item.pending.phone }} · {{ item.pending.phonePurpose }}</text>
        <view class="civic-favorite__actions">
          <MobileAction variant="link" class="civic-favorite__dial" :aria-label="'采用' + item.name + '的新号码 ' + item.pending.phone"
            @click="emit('confirm-number', item.id)">采用新号码</MobileAction>
          <MobileAction v-if="item.pending.phoneSourceUrl" class="civic-favorite__source" variant="link"
            @click="copySource(item.pending.phoneSourceUrl)">复制来源</MobileAction>
          <text v-else class="civic-favorites__meta">来源：附近机构目录</text>
        </view>
      </template>
      <view v-else class="civic-favorite__actions">
        <MobileAction variant="link" class="civic-favorite__dial" :aria-label="'拨打' + item.name + item.phonePurpose + ' ' + item.phone"
          @click="emit('dial', item.phone)">
          <MobileIcon name="phone" size="16px" tone="accent" />
          <text class="civic-favorite__dial-label">{{ item.phone }}</text>
        </MobileAction>
        <text class="civic-favorites__meta">{{ item.phonePurpose }}{{ item.phoneSourceUrl ? '' : ' · 机构目录收录' }}</text>
        <MobileAction v-if="item.phoneSourceUrl" class="civic-favorite__source" variant="link"
          :aria-label="'复制' + item.name + '电话来源' + (item.phonePublishedOn ? '，公布于' + item.phonePublishedOn : '')"
          @click="copySource(item.phoneSourceUrl)">复制来源</MobileAction>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.civic-favorites { display: flex; flex-direction: column; padding: 0 var(--mobile-directory-space-4, 16px) var(--mobile-directory-space-3, 12px); }
.civic-favorite { display: flex; flex-direction: column; padding: 4px 0 6px; border-bottom: 1px solid var(--mobile-workspace-line); }
.civic-favorite__top, .civic-favorite__actions { display: flex; flex-direction: row; align-items: center; }
.civic-favorite__actions { flex-wrap: wrap; }
.civic-favorite__name { flex: 1; min-width: 0; color: var(--mobile-workspace-ink); font-size: var(--mobile-type-action, 15px); font-weight: 700; line-height: 1.4; }
.civic-favorites__meta, .civic-favorite__new, .civic-favorite__notice { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.55; }
.civic-favorite__new, .civic-favorite__notice { color: var(--mobile-workspace-ink); }
.civic-favorite__notice { margin-top: 6px; font-weight: 650; }
.civic-favorite__dial.mobile-action, .civic-favorite__remove.mobile-action, .civic-favorite__source.mobile-action { min-height: 44px; min-width: 44px; padding: 0; }
.civic-favorite__dial.mobile-action { display: flex; flex-direction: row; align-items: center; gap: 6px; margin-right: 8px; color: var(--mobile-workspace-accent); font-weight: 650; }
.civic-favorite__dial-label { color: var(--mobile-workspace-accent); font-weight: 650; }
.civic-favorite__remove.mobile-action, .civic-favorite__source.mobile-action { margin-left: 8px; font-size: var(--mobile-type-caption, 13px); }
.civic-favorite__source.mobile-action { color: var(--mobile-workspace-muted); }
</style>

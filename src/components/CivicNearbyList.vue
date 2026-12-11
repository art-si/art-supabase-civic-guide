<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileEmptyState from '@mobile-core/components/MobileEmptyState.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import MobileLoadingStatus from '@mobile-core/components/MobileLoadingStatus.vue'
import MobileSkeleton from '@mobile-core/components/MobileSkeleton.vue'
import { displayDistance, type NearbyPlace, type NearbyResult } from '@/domain/nearby-lookup'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
const props = defineProps<{
  heading: string
  directory?: NearbyResult
  medical: boolean
  emergency: boolean
  searching: boolean
  locating: boolean
  searchQuery: string
  error: string
  loadingMore: boolean
  moreError: string
  favoriteIds: readonly string[]
}>()
const emit = defineEmits<{
  dial: [number: string]
  favorite: [place: NearbyPlace]
  retry: []
  'clear-search': []
  'load-more': [retry?: boolean]
  'copy-source': [url: string]
}>()
const emergencyLabels = { adult: '成人急诊', pediatric: '儿童急诊', general: '急诊' }
const skeletonRows = ref(3)
watch(() => props.directory?.places.length, count => {
  if (count) skeletonRows.value = Math.min(5, Math.max(3, count))
})
const busy = computed(() => props.searching || props.locating)
const limited = computed(() => props.directory?.partial || props.directory?.searchLimited)
const canFavorite = (place: NearbyPlace) => Boolean(place.phone)
function displayPhone(phone: string) {
  return phone.replace(/^(010|02\d|0[3-9]\d{2})(\d{7,8})$/, '$1-$2')
}
</script>

<template>
  <view class="civic-results" role="region" :aria-label="heading" :aria-busy="busy">
    <view v-if="busy" class="civic-list-skeleton">
      <MobileSkeleton v-for="row in skeletonRows" :key="row" class="civic-place-skeleton"
        :label="row === 1 ? '正在查询机构' : ''" row="text" :row-height="82" bare />
    </view>
    <template v-else>
      <MobileEmptyState v-if="error && !directory?.places.length" class="civic-directory-empty" density="compact" icon="location"
        :title="medical ? '附近医院未能加载' : '附近机构未能加载'" :description="error" show-actions>
        <MobileAction class="civic-list-action" variant="link" @click="emit('retry')">重新查询</MobileAction>
      </MobileEmptyState>
      <view v-else-if="error" class="civic-result-error">
        <text class="civic-list-meta" role="status">{{ error }}</text>
        <MobileAction class="civic-list-action" variant="link" @click="emit('retry')">重试</MobileAction>
      </view>
      <view v-if="directory && (!error || directory.places.length)">
        <text v-if="limited && (directory.places.length || directory.nextCursor)" class="civic-result-note civic-list-meta" role="status">结果可能不全</text>
        <MobileEmptyState v-if="!directory.places.length && !directory.nextCursor && !loadingMore && !moreError && !error"
          class="civic-directory-empty" density="compact" :icon="searchQuery ? 'search' : 'location'"
          :title="searchQuery ? (medical ? '未找到匹配的医院' : '未找到匹配的机构') : emergency ? '未查到有公开电话的附近机构' : '未查到附近机构'"
          :description="limited ? '本次查询覆盖有限。' : undefined" :show-actions="Boolean(searchQuery) || limited">
          <MobileAction v-if="searchQuery" class="civic-list-action" variant="link" @click="emit('clear-search')">清除搜索</MobileAction>
          <MobileAction v-else-if="limited" class="civic-list-action" variant="link" @click="emit('retry')">重新查询</MobileAction>
        </MobileEmptyState>
        <text v-if="directory.nameLookup" class="civic-result-note civic-list-meta">按名称找到 · 不限附近范围</text>
        <view v-for="place in directory.places" :key="place.id" class="civic-place">
          <view class="civic-place-head">
            <text class="civic-place-name">{{ place.name }}</text>
            <text class="civic-distance" :aria-label="'直线距离 ' + displayDistance(place.distanceM)">{{ displayDistance(place.distanceM) }}</text>
          </view>
          <text v-if="place.address" class="civic-list-meta civic-place-address">{{ place.address }}</text>
          <view v-if="place.tags?.length || place.emergencyType" class="civic-place-tags">
            <text v-if="place.emergencyType" class="civic-place-tag civic-place-tag--grade">{{ emergencyLabels[place.emergencyType] }}</text>
            <text v-for="tag in place.tags?.filter(item => !place.emergencyType || item.label !== emergencyLabels[place.emergencyType])" :key="tag.kind + tag.label" class="civic-place-tag"
              :class="{ 'civic-place-tag--grade': tag.kind === 'grade', 'civic-place-tag--type': tag.kind === 'type' }">{{ tag.label }}</text>
          </view>
          <view v-if="place.phone" class="civic-place-actions">
            <view class="civic-place-contact">
              <MobileAction class="civic-list-action civic-place-dial" variant="link"
              :aria-label="'拨打 ' + place.name + ' ' + place.phone + (place.phonePurpose ? '，' + place.phonePurpose : '')"
              @click="emit('dial', place.phone)">
              <MobileIcon name="phone" size="16px" tone="accent" />
              <text class="civic-place-action-label">{{ displayPhone(place.phone) }}</text>
            </MobileAction>
            <text v-if="place.phonePurpose" class="civic-list-meta civic-phone-purpose">{{ place.phonePurpose }}</text>
            <!-- #ifdef H5 -->
            <a v-if="place.phoneSourceUrl" class="civic-list-meta civic-source-link" :href="place.phoneSourceUrl" target="_blank" rel="noopener noreferrer"
              :aria-label="place.name + '的电话来源' + (place.phonePublishedOn ? '，公布于 ' + place.phonePublishedOn : '')">来源</a>
            <!-- #endif -->
            <!-- #ifndef H5 -->
            <MobileAction v-if="place.phoneSourceUrl" class="civic-list-action civic-source-copy" variant="link"
              :aria-label="'复制' + place.name + '的电话来源'" @click="emit('copy-source', place.phoneSourceUrl)">复制来源</MobileAction>
            <!-- #endif -->
            </view>
            <MobileAction v-if="canFavorite(place)" class="civic-list-action civic-save-place" variant="link"
              :aria-label="(favoriteIds.includes(place.id) ? '取消收藏' : '收藏') + place.name" :aria-pressed="favoriteIds.includes(place.id)"
              @click="emit('favorite', place)">
              <MobileIcon name="heart" size="17px" :tone="favoriteIds.includes(place.id) ? 'accent' : 'muted'" />
              <text class="civic-place-action-label civic-place-action-label--compact">{{ favoriteIds.includes(place.id) ? '已收藏' : '收藏' }}</text>
            </MobileAction>
          </view>
        </view>
        <view class="civic-more">
          <MobileLoadingStatus v-if="loadingMore" class="civic-inline-loading" :label="medical ? '正在加载更多医院' : '正在加载更多机构'" block />
          <MobileEmptyState v-else-if="moreError && !directory.places.length" class="civic-directory-empty" density="compact" icon="location"
            title="更多机构未能加载" :description="moreError" show-actions>
            <MobileAction class="civic-list-action" variant="link" @click="emit('load-more', true)">重试加载</MobileAction>
          </MobileEmptyState>
          <template v-else-if="moreError">
            <text class="civic-list-meta" role="status">{{ moreError }}</text>
            <MobileAction class="civic-list-action" variant="link" @click="emit('load-more', true)">重试加载</MobileAction>
          </template>
          <MobileAction v-if="directory.nextCursor && !directory.places.length && !loadingMore && !moreError" class="civic-list-action" variant="link" @click="emit('load-more')">继续查找附近机构</MobileAction>
          <!-- #ifdef MP-WEIXIN -->
          <MobileAction v-if="directory.nextCursor && directory.places.length && !loadingMore && !moreError" class="civic-list-action" variant="link" @click="emit('load-more')">继续加载</MobileAction>
          <!-- #endif -->
          <slot />
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.civic-results, .civic-directory-empty { width: 100%; box-sizing: border-box; }
.civic-place-head, .civic-place-actions, .civic-place-contact, .civic-place-tags { display: flex; flex-direction: row; }
.civic-place-head { align-items: flex-start; justify-content: space-between; gap: var(--mobile-directory-space-2); }
.civic-place-name { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-action, 15px); font-weight: 700; line-height: 1.4; }
.civic-list-meta, .civic-distance { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.5; }
.civic-place { padding: 8px 0 4px; margin-top: 4px; border-top: 1px solid var(--mobile-workspace-line); }
.civic-place-name { flex: 1; min-width: 0; }
.civic-distance { flex-shrink: 0; }
.civic-place-address { display: block; margin-top: 4px; }
.civic-place-tags, .civic-place-contact { flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.civic-place-contact { flex: 1; min-width: 0; }
.civic-place-tags { margin-top: 4px; }
.civic-place-actions { align-items: flex-start; gap: 8px; margin-top: 1px; }
.civic-place-tag { padding: 2px var(--mobile-directory-space-2); border-radius: 6px; color: var(--mobile-workspace-muted); background-color: var(--mobile-directory-subtle); font-size: var(--mobile-type-caption, 12px); }
.civic-place-tag--type { background-color: transparent; box-shadow: inset 0 0 0 1px var(--mobile-workspace-line); }
.civic-place-tag--grade { color: var(--mobile-directory-success); font-weight: 700; }
.civic-list-action.mobile-action { min-height: 44px; padding: 0 2px; color: var(--mobile-workspace-accent); }
.civic-place-dial.mobile-action { font-weight: 650; }
.civic-place-action-label { margin-left: 6px; color: var(--mobile-workspace-accent); font-size: var(--mobile-type-label, 13px); font-weight: 650; }
.civic-place-action-label--compact { font-size: var(--mobile-type-caption, 12px); }
.civic-save-place.mobile-action { flex-shrink: 0; min-width: 44px; font-size: var(--mobile-type-caption, 13px); }
.civic-source-copy.mobile-action { font-size: var(--mobile-type-caption, 13px); }
.civic-result-note { display: block; margin-top: 4px; }
.civic-result-error { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 8px; }
.civic-more { display: flex; flex-direction: column; align-items: center; padding-top: var(--mobile-directory-space-2); }
.civic-inline-loading { --mobile-loading-size: 16px; --mobile-loading-gap: 8px; }
.civic-list-skeleton { display: flex; flex-direction: column; align-items: stretch; width: 100%; min-height: 246px; }
.civic-place-skeleton { --mobile-skeleton-title-width: 70%; --mobile-skeleton-short-width: 45%; }
/* #ifdef H5 */
.civic-place-name, .civic-place-address { overflow-wrap: anywhere; }
.civic-distance, .civic-place-dial { font-variant-numeric: tabular-nums; }
.civic-source-link { min-height: 44px; display: inline-flex; align-items: center; color: var(--mobile-workspace-accent); }
/* #endif */
</style>

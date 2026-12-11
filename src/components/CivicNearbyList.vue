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
const hasCloserUnlisted = computed(() => {
  const distance = props.directory?.nearestWithoutPhoneM
  const first = props.directory?.places[0]
  return !props.directory?.nameLookup && distance !== undefined && !!first && distance < first.distanceM
})
const canFavorite = (place: NearbyPlace) => Boolean(place.phone)
function displayPhone(phone: string) {
  return phone.replace(/^(010|02\d|0[3-9]\d{2})(\d{7,8})$/, '$1-$2')
}
</script>

<template>
  <view class="civic-results" :aria-busy="busy">
    <view class="civic-results-heading">
      <text class="civic-list-title" role="heading" aria-level="3">{{ heading }}</text>
      <text class="civic-list-meta">{{ directory?.nameLookup ? '按名称匹配 · 直线距离' : emergency ? '有公开电话 · 直线距离' : '按直线距离排序' }}</text>
    </view>
    <view v-if="busy" class="civic-list-skeleton">
      <MobileSkeleton v-for="row in skeletonRows" :key="row" class="civic-place-skeleton"
        :label="row === 1 ? '正在查询机构' : ''" row="text" bare />
    </view>
    <template v-else>
      <view v-if="error" class="civic-result-error">
        <text class="civic-list-meta" role="status">{{ error }}</text>
        <MobileAction class="civic-list-action" variant="link" @click="emit('retry')">重试</MobileAction>
      </view>
      <view v-if="directory && (!error || directory.places.length)">
        <text v-if="limited && (directory.places.length || directory.nextCursor)" class="civic-result-note civic-list-meta" role="status">本次查询覆盖有限，结果可能不全。</text>
        <text v-if="hasCloserUnlisted" class="civic-result-note civic-list-meta">有更近的机构未查到公开电话，未列入下方结果。</text>
        <MobileEmptyState v-if="!directory.places.length && !directory.nextCursor && !loadingMore && !moreError && !error"
          class="civic-directory-empty" :icon="searchQuery ? 'search' : 'location'"
          :title="limited ? '本次未查到可联系的机构' : searchQuery ? '未找到匹配机构' : emergency ? '未查到有公开电话的附近机构' : '未查到附近机构'"
          :description="limited ? '查询覆盖有限，可稍后重试或换一个地点。' : searchQuery ? (medical ? '试试完整院名，或加上城市名。' : '试试完整机构名，或换一个地点。') : '可更换地点后再查。'" />
        <text v-if="directory.nameLookup" class="civic-result-note civic-list-meta">按名称找到 · 不限附近范围</text>
        <view v-for="place in directory.places" :key="place.id" class="civic-place">
          <view class="civic-place-head">
            <text class="civic-place-name">{{ place.name }}</text>
            <text class="civic-distance">{{ displayDistance(place.distanceM) }}</text>
          </view>
          <text v-if="place.address" class="civic-list-meta civic-place-address">{{ place.address }}</text>
          <view v-if="place.tags?.length || place.emergencyType" class="civic-place-tags">
            <text v-if="place.emergencyType" class="civic-place-tag civic-place-tag--grade">{{ emergencyLabels[place.emergencyType] }}</text>
            <text v-for="tag in place.tags" :key="tag.kind + tag.label" class="civic-place-tag"
              :class="{ 'civic-place-tag--grade': tag.kind === 'grade', 'civic-place-tag--type': tag.kind === 'type' }">{{ tag.label }}</text>
          </view>
          <view v-if="place.phone" class="civic-place-actions">
            <MobileAction class="civic-list-action civic-place-dial" variant="link"
              :aria-label="'拨打 ' + place.name + ' ' + place.phone + (place.phonePurpose ? '，' + place.phonePurpose : '')"
              @click="emit('dial', place.phone)">
              <MobileIcon name="phone" size="16px" />
              <text>{{ displayPhone(place.phone) }}</text>
            </MobileAction>
            <text class="civic-list-meta civic-phone-purpose">{{ place.phonePurpose || '机构公开电话' }}</text>
            <!-- #ifdef H5 -->
            <a v-if="place.phoneSourceUrl" class="civic-list-meta civic-source-link" :href="place.phoneSourceUrl" target="_blank" rel="noopener noreferrer"
              :aria-label="place.name + '的电话来源' + (place.phonePublishedOn ? '，公布于 ' + place.phonePublishedOn : '')">来源</a>
            <!-- #endif -->
            <!-- #ifndef H5 -->
            <MobileAction v-if="place.phoneSourceUrl" class="civic-list-action civic-source-copy" variant="link"
              :aria-label="'复制' + place.name + '的电话来源'" @click="emit('copy-source', place.phoneSourceUrl)">复制来源</MobileAction>
            <!-- #endif -->
            <MobileAction v-if="canFavorite(place)" class="civic-list-action civic-save-place" variant="link"
              :aria-label="(favoriteIds.includes(place.id) ? '取消收藏' : '收藏') + place.name" :aria-pressed="favoriteIds.includes(place.id)"
              @click="emit('favorite', place)">
              <MobileIcon name="heart" size="17px" :tone="favoriteIds.includes(place.id) ? 'accent' : 'muted'" />
              <text>{{ favoriteIds.includes(place.id) ? '已收藏' : '收藏' }}</text>
            </MobileAction>
          </view>
        </view>
        <view class="civic-more">
          <MobileLoadingStatus v-if="loadingMore" class="civic-inline-loading" :label="medical ? '正在加载更多医院' : '正在加载更多机构'" block />
          <text v-else-if="moreError" class="civic-list-meta" role="status">{{ moreError }}</text>
          <MobileAction v-if="!loadingMore && moreError" class="civic-list-action" variant="link" @click="emit('load-more', true)">重试加载</MobileAction>
          <!-- #ifdef MP-WEIXIN -->
          <MobileAction v-if="directory.nextCursor && !loadingMore && !moreError" class="civic-list-action" variant="link" @click="emit('load-more')">继续加载</MobileAction>
          <!-- #endif -->
          <slot />
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped lang="scss">
.civic-results, .civic-directory-empty { width: 100%; box-sizing: border-box; }
.civic-results-heading, .civic-place-head, .civic-place-actions, .civic-place-tags { display: flex; flex-direction: row; }
.civic-results-heading, .civic-place-head { align-items: flex-start; justify-content: space-between; gap: var(--mobile-directory-space-2); }
.civic-results-heading { align-items: baseline; flex-wrap: wrap; margin: 10px 0 4px; }
.civic-list-title, .civic-place-name { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-action, 15px); font-weight: 700; line-height: 1.4; }
.civic-list-meta, .civic-distance { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.5; }
.civic-place { padding: 10px 0 4px; margin-top: 8px; border-top: 1px solid var(--mobile-workspace-line); }
.civic-place-name { flex: 1; min-width: 0; }
.civic-distance { flex-shrink: 0; }
.civic-place-address { display: block; margin-top: 4px; }
.civic-place-tags, .civic-place-actions { flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.civic-place-tags { margin-top: 4px; }
.civic-place-actions { margin-top: 1px; }
.civic-place-tag { padding: 2px var(--mobile-directory-space-2); border-radius: 6px; color: var(--mobile-workspace-muted); background-color: var(--mobile-directory-subtle); font-size: var(--mobile-type-caption, 12px); }
.civic-place-tag--type { background-color: transparent; box-shadow: inset 0 0 0 1px var(--mobile-workspace-line); }
.civic-place-tag--grade { color: var(--mobile-directory-success); font-weight: 700; }
.civic-list-action.mobile-action { min-height: 44px; padding: 0 2px; color: var(--mobile-workspace-accent); }
.civic-place-dial.mobile-action, .civic-save-place.mobile-action { display: flex; flex-direction: row; align-items: center; gap: 6px; }
.civic-place-dial.mobile-action { font-weight: 650; }
.civic-save-place.mobile-action { margin-left: auto; font-size: var(--mobile-type-caption, 13px); }
.civic-source-copy.mobile-action { font-size: var(--mobile-type-caption, 13px); }
.civic-result-note { display: block; margin-top: 4px; }
.civic-result-error { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; gap: 8px; }
.civic-more { display: flex; flex-direction: column; align-items: center; padding-top: var(--mobile-directory-space-2); }
.civic-inline-loading { --mobile-loading-size: 16px; --mobile-loading-gap: 8px; }
.civic-list-skeleton { min-height: 246px; }
.civic-place-skeleton { display: flex; flex-direction: column; width: 100%; box-sizing: border-box; min-height: 82px; justify-content: center; padding: var(--mobile-directory-space-3) 0; border-bottom: 1px solid var(--mobile-workspace-line); --mobile-skeleton-title-width: 70%; --mobile-skeleton-short-width: 45%; }
/* #ifdef H5 */
.civic-place-name, .civic-place-address { overflow-wrap: anywhere; }
.civic-distance, .civic-place-dial { font-variant-numeric: tabular-nums; }
.civic-source-link { min-height: 44px; display: inline-flex; align-items: center; color: var(--mobile-workspace-accent); }
/* #endif */
</style>

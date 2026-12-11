<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileBottomSheet from '@mobile-core/components/MobileBottomSheet.vue'
import MobileEmptyState from '@mobile-core/components/MobileEmptyState.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import MobileSearch from '@mobile-core/components/MobileSearch.vue'
import MobileLoadingStatus from '@mobile-core/components/MobileLoadingStatus.vue'
import type { LocationCoordinates } from '@mobile-core/location'
import type { OriginSuggestion } from '@/domain/nearby-lookup'
// #ifdef H5
import { accurateEnough, lookupNearby } from '@/domain/nearby-lookup'
import MobileMap from '@mobile-core/components/MobileMap.vue'
import { createAmapBrowserLoader } from '@mobile-core/amap-js'
import { captureBrowserGcj02 } from '@mobile-core/location'
import { createMapPin, type MapLngLat, type MapPoint, type MobileMapInstance, type MobileMapSdk } from '@mobile-core/map'
// #endif

defineOptions({ options: { styleIsolation: 'apply-shared' } })
const props = defineProps<{
  point?: LocationCoordinates
  places?: readonly OriginSuggestion[]
  searchStatus?: string
  searching?: boolean
  triggerId?: string
}>()
const query = defineModel<string>('query', { required: true })
const emit = defineEmits<{
  close: []
  search: [value: string]
  select: [place: OriginSuggestion]
  pick: [point: LocationCoordinates]
}>()
const visible = ref(true)
const keyboardHeight = ref(0)
const searchInputVersion = ref(0)
const draft = ref<LocationCoordinates>()
const draftPlace = ref<OriginSuggestion>()
const draftName = ref('')
const draftAddress = ref('')
const resolving = ref(false)
const perspectiveAvailable = ref(false)
const threeDimensional = ref(false)
const locating = ref(false)
const locateMessage = ref('')
const mapReady = ref(false)
const mapFailed = ref(false)
const mapReload = ref(0)
const canMap = ref(false)
let saved: LocationCoordinates | undefined
let savedPlace: OriginSuggestion | undefined

const options = computed(() => (props.places || []).map(place => ({
  id: place.id, label: place.name, description: place.address === place.name ? '' : place.address
})))
const fallback = computed(() => !canMap.value || mapFailed.value)
const noMatchingPlace = computed(() => props.searchStatus?.startsWith('没找到'))
const fallbackTitle = computed(() => props.searchStatus
  ? (noMatchingPlace.value ? '未找到匹配的地点' : '未能完成搜索')
  : (mapFailed.value ? '地图未能加载' : '搜索地点以设置位置'))
const fallbackDescription = computed(() => props.searchStatus
  ? (noMatchingPlace.value ? '试试加上城市或区名。' : props.searchStatus)
  : (mapFailed.value ? '仍可搜索地点。' : undefined))

function validPoint(point?: LocationCoordinates): point is LocationCoordinates {
  return Boolean(point && Number.isFinite(point.longitude) && Number.isFinite(point.latitude)
    && Math.abs(point.longitude) <= 180 && Math.abs(point.latitude) <= 90)
}

function clearSearchForSelection() {
  if (!query.value) return
  // Uni H5 may retain the old native input text when its model is reset programmatically.
  query.value = ''
  searchInputVersion.value++
}
function selectResult(id: string) {
  const place = props.places?.find(item => item.id === id)
  if (!validPoint(place) || !place || !visible.value) return
  // Selecting a search result creates a draft on every platform; only Confirm applies it.
  // #ifdef H5
  cancelPendingLocation()
  selectionVersion++
  // #endif
  draft.value = place
  draftPlace.value = place
  draftName.value = place.name
  draftAddress.value = place.address !== place.name ? place.address : ''
  resolving.value = false
  clearSearchForSelection()
  // #ifdef H5
  showPin(place)
  recenter(place)
  // #endif
  // #ifndef H5
  uni.hideKeyboard()
  // #endif
}
function confirmPoint() {
  if (!validPoint(draft.value) || !visible.value || query.value.trim()) return
  savedPlace = draftPlace.value
  saved = draft.value
  visible.value = false
}
function finish() {
  if (savedPlace) emit('select', savedPlace)
  else if (saved) emit('pick', saved)
  else emit('close')
}

// #ifdef H5
const publicKey = String(import.meta.env.VITE_CIVIC_AMAP_JS_KEY || '').trim()
canMap.value = Boolean(publicKey)
const loadAmap = createAmapBrowserLoader(publicKey)
let map: MobileMapInstance | undefined
let sdk: MobileMapSdk | undefined
let pin: InstanceType<MobileMapSdk['Marker']> | undefined
let locationVersion = 0
let selectionVersion = 0

const mapOptions = computed(() => ({
  ...(validPoint(props.point) ? { center: [props.point.longitude, props.point.latitude], zoom: 16 }
    : { center: [104, 34], zoom: 4 }),
  viewMode: '3D', pitch: 0, dragEnable: true, zoomEnable: true, doubleClickZoom: true,
  keyboardEnable: true, rotateEnable: false, pitchEnable: false, isHotspot: false,
  features: ['bg', 'road', 'building', 'point']
}))
const asPair = (point: LocationCoordinates): MapPoint => [point.longitude, point.latitude]
const asFix = (point: MapLngLat): LocationCoordinates => ({ longitude: point.getLng(), latitude: point.getLat() })
function showPin(point: LocationCoordinates) {
  if (!map || !sdk) return
  if (pin) pin.setPosition(asPair(point))
  else {
    pin = new sdk.Marker({ position: asPair(point), content: createMapPin('选点位置'), anchor: 'bottom-center', bubble: false })
    map.add(pin)
  }
}
function choosePoint(point: LocationCoordinates) {
  if (!visible.value || !validPoint(point)) return
  const current = ++selectionVersion
  draft.value = point
  draftPlace.value = undefined
  draftName.value = ''
  draftAddress.value = ''
  locateMessage.value = ''
  showPin(point)
  resolving.value = true
  void lookupNearby(point, 'location').then(result => {
    if (current !== selectionVersion || !visible.value) return
    draftName.value = result.landmark?.name || ''
    draftAddress.value = result.area || result.address || ''
    if (draftName.value === draftAddress.value) draftAddress.value = ''
  }).catch(() => { /* Keep coordinates selectable if the address cannot be resolved. */ }).finally(() => {
    if (current === selectionVersion) resolving.value = false
  })
}
function togglePerspective() {
  if (!map?.setPitch || !map.getPitch || !perspectiveAvailable.value) return
  map.setPitch(threeDimensional.value ? 0 : 40, true)
  threeDimensional.value = map.getPitch() > 0
}
function recenter(point: LocationCoordinates) {
  map?.setCenter(asPair(point))
  if (map && map.getZoom() < 15) map.setZoom(16)
}
function bindMap(instance: MobileMapInstance, provider: MobileMapSdk) {
  map = instance
  sdk = provider
  perspectiveAvailable.value = !!instance.setPitch && !!instance.getPitch &&
    (provider as MobileMapSdk & { Browser?: { isWebGL?: boolean } }).Browser?.isWebGL !== false
  threeDimensional.value = false
  pin = undefined
  const initial = draft.value || props.point
  if (validPoint(initial)) {
    showPin(initial)
    if (draft.value) recenter(initial)
  }
  instance.on('click', event => {
    if (map !== instance || !event?.lnglat) return
    cancelPendingLocation()
    clearSearchForSelection()
    choosePoint(asFix(event.lnglat))
  })
  instance.on('dragstart', () => { if (map === instance) cancelPendingLocation() })
  instance.on('dragend', () => {
    if (map === instance) { cancelPendingLocation(); clearSearchForSelection(); choosePoint(asFix(instance.getCenter())) }
  })
}
function mapLoading(loading: boolean) {
  mapReady.value = !loading
  if (loading) mapFailed.value = false
}
function onMapError() {
  cancelPendingLocation()
  mapFailed.value = true
  mapReady.value = false
  map = undefined
  sdk = undefined
  pin = undefined
}
function retryMap() {
  mapFailed.value = false
  mapReady.value = false
  mapReload.value++
}
function cancelPendingLocation() {
  locationVersion++
  locating.value = false
  locateMessage.value = ''
}
async function locateMap() {
  if (locating.value || !visible.value || !mapReady.value) return
  const call = ++locationVersion
  locating.value = true
  locateMessage.value = ''
  try {
    const point = await captureBrowserGcj02()
    if (call !== locationVersion || !visible.value) return
    if (!validPoint(point)) throw new Error('未获得可用位置，请在地图上选点。')
    if (!accurateEnough(point)) {
      recenter(point)
      locateMessage.value = '定位精度不足，请在地图上选点。'
      return
    }
    choosePoint(point)
    recenter(point)
  } catch (error) {
    if (call === locationVersion && visible.value) locateMessage.value = error instanceof Error ? error.message : '定位不可用，请在地图上选点。'
  } finally {
    if (call === locationVersion) locating.value = false
  }
}
watch(visible, () => { locationVersion++; selectionVersion++ }, { flush: 'sync' })
// #endif
</script>

<template>
  <MobileBottomSheet v-model="visible" title="选择位置" close-label="关闭位置选择"
    dialog-id="civic-location-picker" :trigger-id="triggerId" :z-index="65" :fullscreen="!fallback"
    :keyboard-height="keyboardHeight" @after-leave="finish">
    <view class="civic-picker-stage" :class="{ 'civic-picker-stage--map': !fallback, 'civic-picker-stage--fallback': fallback }">
      <view class="civic-picker-search" :class="{ 'civic-picker-search--map': !fallback }">
        <MobileSearch v-model="query" :key="searchInputVersion" name="civic-origin-search" label="查找定位地点"
          placeholder="搜地点或地标" :maxlength="60" live action-label=""
          :floating-suggestions="!fallback" compact-suggestions suggestion-icon="location"
          :suggestions="options" @search="$emit('search', $event)" @select="selectResult"
          @keyboard="keyboardHeight = $event" />
      </view>
      <!-- #ifdef H5 -->
      <MobileMap v-if="canMap && !mapFailed" class="civic-picker-map" :load="loadAmap" :options="mapOptions"
        :reload-key="mapReload" label="高德选点地图" focusable
        @ready="bindMap" @loading="mapLoading" @error="onMapError">
        <template #loading><MobileLoadingStatus label="正在加载地图" block /></template>
        <template #controls>
          <MobileAction v-if="mapReady && perspectiveAvailable" class="civic-picker-control civic-picker-perspective" variant="icon"
            :aria-label="threeDimensional ? '切换二维地图' : '切换三维地图'" :aria-pressed="threeDimensional" @click="togglePerspective">
            <text>{{ threeDimensional ? '2D' : '3D' }}</text>
          </MobileAction>
          <MobileAction v-if="mapReady" class="civic-picker-control" variant="icon"
            :aria-label="locating ? '正在定位' : '回到当前位置'" :disabled="locating" @click="locateMap">
            <MobileIcon name="locate" size="22px" tone="accent" />
          </MobileAction>
        </template>
      </MobileMap>
      <!-- #endif -->
      <view v-if="draft && !query.trim() && !options.length" class="civic-picker-selection"
        :class="fallback ? 'civic-picker-selection--fallback' : 'civic-picker-selection--map'">
        <view class="civic-picker-selection-copy" role="region" aria-label="已选地点名称和地址" :tabindex="draftAddress ? 0 : undefined">
          <text class="civic-picker-selection-name">{{ draftName || (draftAddress ? '已选位置' : '地图选点') }}</text>
          <MobileLoadingStatus v-if="resolving" label="正在识别地点" />
          <text v-else-if="draftAddress" class="civic-picker-note">{{ draftAddress }}</text>
        </view>
        <MobileAction class="civic-picker-accept" tone="primary" block aria-label="确认选点" @click="confirmPoint">确认选点</MobileAction>
      </view>
      <view v-if="searching || locating || (!fallback && (searchStatus || locateMessage))"
        class="civic-picker-status" :class="{ 'civic-picker-status--map': !fallback }" aria-live="polite">
        <MobileLoadingStatus v-if="searching || locating" :label="locating ? '正在定位' : '正在搜索地点'" />
        <text v-else-if="searchStatus || locateMessage" class="civic-picker-note" role="status">{{ searchStatus || locateMessage }}</text>
      </view>
      <MobileEmptyState v-else-if="fallback && !options.length && (!draft || query.trim())"
        density="compact" :icon="mapFailed && !searchStatus ? 'location' : 'search'"
        :title="fallbackTitle" :description="fallbackDescription" :show-actions="mapFailed">
        <!-- #ifdef H5 -->
        <MobileAction v-if="mapFailed" class="civic-picker-retry" variant="link" @click="retryMap">重载地图</MobileAction>
        <!-- #endif -->
      </MobileEmptyState>
    </view>
  </MobileBottomSheet>
</template>

<style scoped>
.civic-picker-search--map {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  z-index: 115;
}
.civic-picker-stage {
  position: relative;
  width: 100%;
  box-sizing: border-box;
}
.civic-picker-stage--map { height: 100%; }
.civic-picker-stage--fallback { padding: var(--mobile-directory-space-3) var(--mobile-directory-space-4); }
.civic-picker-map { --mobile-map-height: 100%; }
.civic-picker-stage { --mobile-loading-size: 16px; --mobile-loading-gap: var(--mobile-directory-space-2); }
.civic-picker-selection {
  display: flex; flex-direction: column; gap: var(--mobile-directory-space-2); padding: var(--mobile-directory-space-3);
  background: var(--mobile-workspace-surface); border: 1px solid var(--mobile-workspace-line);
  border-radius: var(--mobile-directory-radius-control);
}
.civic-picker-selection--map {
  position: absolute; z-index: 100; left: var(--mobile-directory-space-3); right: 64px; bottom: var(--mobile-directory-space-3);
  max-width: 360px; box-shadow: 0 3px 16px #0002;
}
.civic-picker-selection--fallback { margin-top: var(--mobile-directory-space-3); }
.civic-picker-selection-copy { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.civic-picker-selection-name {
  color: var(--mobile-workspace-ink);
  font-size: var(--mobile-type-action, 15px);
  line-height: 1.4;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.civic-picker-perspective { font-weight: 750; }
.civic-picker-status {
  padding: var(--mobile-directory-space-2);
  background-color: var(--mobile-workspace-surface);
  border-radius: var(--mobile-directory-radius-control);
}
.civic-picker-status--map {
  position: absolute;
  left: var(--mobile-directory-space-4);
  right: var(--mobile-directory-space-4);
  top: 68px;
}
.civic-picker-note {
  color: var(--mobile-workspace-muted);
  font-size: var(--mobile-type-label, 13px);
  line-height: 1.5;
}
.civic-picker-control.mobile-action,
.civic-picker-retry.mobile-action {
  min-height: var(--mobile-directory-touch);
  box-sizing: border-box;
  border-radius: var(--mobile-directory-radius-control);
}
.civic-picker-control.mobile-action {
  width: var(--mobile-directory-touch);
  border: 1px solid var(--mobile-workspace-line);
  background-color: var(--mobile-workspace-surface);
  color: var(--mobile-directory-focus);
}
.civic-picker-accept { width: 100%; }
/* #ifdef H5 */
.civic-picker-search--map {
  left: max(var(--mobile-directory-space-3), env(safe-area-inset-left));
  right: max(var(--mobile-directory-space-3), env(safe-area-inset-right));
}
.civic-picker-search :deep(.mobile-search-group--compact-suggestions .mobile-search__suggestions) {
  max-height: min(288px, calc(var(--mobile-sheet-viewport-height, 100dvh) * 0.36));
}
.civic-picker-selection--map {
  left: max(var(--mobile-directory-space-3), env(safe-area-inset-left));
  right: calc(56px + max(var(--mobile-directory-space-3), env(safe-area-inset-right)));
  bottom: max(var(--mobile-directory-space-3), env(safe-area-inset-bottom));
}
.civic-picker-map :deep(.mobile-map__controls) {
  right: max(var(--mobile-directory-space-3), env(safe-area-inset-right));
}
.civic-picker-selection-copy {
  max-height: min(68px, calc(var(--mobile-sheet-viewport-height, 100dvh) * 0.21));
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--mobile-workspace-muted) transparent;
}
.civic-picker-selection-copy:focus-visible {
  outline: 2px solid var(--mobile-workspace-focus);
  outline-offset: -2px;
}
.civic-picker-selection-name,
.civic-picker-selection-copy .civic-picker-note { flex-shrink: 0; overflow-wrap: anywhere; }
.civic-picker-status { z-index: 95; }
.civic-picker-status--map { pointer-events: none; }
.civic-picker-accept.mobile-action { pointer-events: auto; }

@media (orientation: landscape) and (max-height: 460px) {
  .civic-picker-selection {
    flex-direction: row;
    align-items: flex-end;
    padding: var(--mobile-directory-space-2);
  }
  .civic-picker-selection-copy { flex: 1; }
  .civic-picker-accept { width: auto; flex-shrink: 0; }
}
/* #endif */
</style>

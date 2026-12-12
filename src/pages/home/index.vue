<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileBottomSheet from '@mobile-core/components/MobileBottomSheet.vue'
import MobileConfirmDialog from '@mobile-core/components/MobileConfirmDialog.vue'
import MobileEmptyState from '@mobile-core/components/MobileEmptyState.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import MobileSearch from '@mobile-core/components/MobileSearch.vue'
import MobileSkeleton from '@mobile-core/components/MobileSkeleton.vue'
import MobileWorkspace from '@mobile-core/components/MobileWorkspace.vue'
import MobileBottomNav from '@mobile-core/components/MobileBottomNav.vue'
import { revealControl, type ElementTarget } from '@mobile-core/form-focus'
import { useMediaReorder } from '@mobile-core/media-reorder'
import type { MobileIconName } from '@mobile-core/icons'
import { directoryTabs, searchDirectory, type DirectoryTab } from '@/domain/directory'
import { channels, type Channel } from '@/domain/channels'
import { arrangedDirectory, defaultDirectoryOrder, emptyUsage, readDirectoryOrder, readUsage, recordView, saveDirectoryOrder, saveUsage } from '@/domain/usage'
import { directoryHeadings, displayDistance, lookupCategory, lookupEndpoint, type NearbyPlace } from '@/domain/nearby-lookup'
import { useCivicNearby } from '@/composables/useCivicNearby'
import CivicLocationPicker from '@/components/CivicLocationPicker.vue'
import CivicLocationDialogs from '@/components/CivicLocationDialogs.vue'
import CivicNearbyList from '@/components/CivicNearbyList.vue'
import CivicSavedView from '@/components/CivicSavedView.vue'
import CivicRecentHistory from '@/components/CivicRecentHistory.vue'
import CivicFavoriteInstitutions from '@/components/CivicFavoriteInstitutions.vue'
import { useFavoriteInstitutions } from '@/domain/favorite-institutions'
import { dialOrOfferCopy } from '@mobile-core/phone-dialer'
import { onShow } from '@dcloudio/uni-app'
// #ifdef APP-HARMONY
import { civicHostedPrivacyStatus, civicHostedPrivacyUrl, civicRequestHostedPrivacy, civicWithdrawHostedPrivacy } from '@/uni_modules/civic-harmony-privacy'
// #endif
// #ifdef APP
import { openNativeWebsite } from '@mobile-core/external-links'
// #endif

const groupIcon: Record<Channel['group'], MobileIconName> = {
  emergency: 'warning', service: 'support', complaint: 'receipt', report: 'flag', petition: 'message'
}
const groupColor: Record<Channel['group'], string> = {
  emergency: 'var(--mobile-directory-danger)', service: 'var(--mobile-directory-success)',
  complaint: 'var(--mobile-directory-info)', report: 'var(--mobile-directory-notice)', petition: 'var(--mobile-directory-info)'
}
const tiles: Record<string, { icon: MobileIconName; label?: string; badge?: string }> = {
  'medical-120': { icon: 'heart-pulse' },
  'fire-119': { icon: 'fire' },
  'police-110': { icon: 'shield' },
  'traffic-122': { icon: 'car-front', label: '交通事故' },
  'government-12345': { icon: 'civic-building', label: '政务热线' },
  'social-security-12333': { icon: 'person-card', label: '人社咨询' },
  'legal-12348': { icon: 'document', label: '法律服务' },
  'medical-insurance': { icon: 'insurance-card' },
  'tax-service': { icon: 'calculator' },
  'housing-fund': { icon: 'house-door', label: '公积金' },
  'immigration-service': { icon: 'passport', label: '出入境' },
  'railway-service': { icon: 'train-front' },
  'disability-service': { icon: 'accessibility', label: '残疾人证' },
  'weather-warning': { icon: 'weather-warning' },
  'consular-protection': { icon: 'globe', label: '海外领保', badge: '12308' },
  'transport-supervision': { icon: 'bus-front', label: '交通投诉' },
  'postal-appeal': { icon: 'box', label: '快递申诉' },
  'consumer-complaint': { icon: 'shopping-bag' },
  'market-report': { icon: 'storefront', label: '市场举报' },
  'online-information': { icon: 'online-report', label: '网络举报' },
  'discipline-12388': { icon: 'inspection', label: '纪检举报' },
  'petition-online': { icon: 'message' }
}
const iconForChannel = (channel: Channel) => tiles[channel.id]?.icon || groupIcon[channel.group]
const query = ref('')
const category = ref<DirectoryTab>('all')
const searchReset = ref(0)
const selected = ref<Channel>()
const detailOpen = ref(false)
const detailTrigger = ref('')
const directoryOrder = ref(defaultDirectoryOrder())
const orderDraft = ref<string[]>([])
const orderOpen = ref(false)
const orderAnnouncement = ref('')
const orderRoot = ref<ElementTarget>()
const orderSelected = ref(-1)
const usage = ref(emptyUsage())
const favoriteStore = useFavoriteInstitutions()
const { favorites } = favoriteStore
const favoriteIds = computed(() => favorites.value.map(item => item.id))
const favoriteToRemove = ref<{ id: string; name: string }>()
const confirmRemoveFavorite = ref(false)
let savedFocusAfterConfirm: 'favorites' | 'recent' | undefined
function requestRemoveFavorite(id: string) {
  const item = favorites.value.find(place => place.id === id)
  if (!item) return
  favoriteToRemove.value = { id: item.id, name: item.name }
  confirmRemoveFavorite.value = true
}
function removeConfirmedFavorite() {
  const item = favoriteToRemove.value
  favoriteToRemove.value = undefined
  if (item && favoriteStore.remove(item.id)) {
    if (favoritesOpen.value) savedFocusAfterConfirm = 'favorites'
    uni.showToast({ title: '已移除', icon: 'none' })
  }
}
function toggleFavorite(place: NearbyPlace) {
  if (favoriteStore.isFavorite(place.id)) requestRemoveFavorite(place.id)
  else uni.showToast({ title: favoriteStore.toggle(place), icon: 'none' })
}
function loadLocalHistory() {
  directoryOrder.value = readDirectoryOrder()
  usage.value = readUsage()
  favoriteStore.load()
}
// #ifndef APP-HARMONY
loadLocalHistory()
// #endif
const homeView = ref<'services' | 'saved'>('services')
const harmonyPrivacyReady = ref(true)
// #ifdef APP-HARMONY
harmonyPrivacyReady.value = false
const privacyStatus = ref('checking')
const privacyRequesting = ref(false)
const confirmPrivacyWithdrawal = ref(false)
function clearPrivacySession() {
  withdrawNearby()
  detailOpen.value = false
  selected.value = undefined
  orderOpen.value = false
  favoritesOpen.value = false
  recentOpen.value = false
  confirmRemoveFavorite.value = false
  favoriteToRemove.value = undefined
  confirmClear.value = false
  savedFocusAfterConfirm = undefined
  recentToOpen = undefined
  usage.value = emptyUsage()
  favoriteStore.clearSession()
  directoryOrder.value = defaultDirectoryOrder()
}
function checkHostedPrivacy() {
  privacyStatus.value = civicHostedPrivacyStatus()
  if (privacyStatus.value === 'agreed' && !harmonyPrivacyReady.value) loadLocalHistory()
  if (privacyStatus.value !== 'agreed' && harmonyPrivacyReady.value) clearPrivacySession()
  harmonyPrivacyReady.value = privacyStatus.value === 'agreed'
}
onShow(checkHostedPrivacy)
async function requestHostedPrivacy() {
  if (privacyRequesting.value) return
  privacyRequesting.value = true
  try {
    if (privacyStatus.value !== 'unavailable') await civicRequestHostedPrivacy()
    checkHostedPrivacy()
    if (privacyStatus.value === 'unavailable') uni.showToast({ title: '隐私声明暂不可用，请稍后重试', icon: 'none' })
  }
  finally { privacyRequesting.value = false }
}
async function openHostedPrivacy() {
  const url = civicHostedPrivacyUrl()
  if (url) await openOfficial(url)
  else uni.showToast({ title: '隐私声明暂不可用，请稍后重试', icon: 'none' })
}
function withdrawHostedPrivacy() {
  if (!civicWithdrawHostedPrivacy()) {
    uni.showToast({ title: '未能撤回，请稍后重试', icon: 'none' })
    return
  }
  clearPrivacySession()
  privacyStatus.value = 'pending'
  harmonyPrivacyReady.value = false
}
// #endif
const homeNav = [
  { key: 'services', label: '服务', icon: 'home' },
  { key: 'saved', label: '常用', icon: 'heart' }
] as const
function switchHomeView(key: string) {
  if ((key !== 'services' && key !== 'saved') || key === homeView.value) return
  homeView.value = key
  void revealControl('civic-view-top-' + key, { focus: false, scrollBodyId: 'civic-scroll', when: () => key === homeView.value })
}
const confirmClear = ref(false)
const favoritesOpen = ref(false)
const recentOpen = ref(false)
let recentToOpen: Channel | undefined
function selectRecent(item: Channel) {
  recentToOpen = item
  recentOpen.value = false
}
function onRecentLeave() {
  const item = recentToOpen
  recentToOpen = undefined
  if (item && harmonyPrivacyReady.value && homeView.value === 'saved') openDetail(item, 'civic-saved-recent')
}
function openSavedView(view: 'favorites' | 'recent' | 'order' | 'location' | 'location-privacy') {
  if (view === 'favorites') favoritesOpen.value = true
  else if (view === 'recent') recentOpen.value = true
  else if (view === 'order') openOrder()
  else if (view === 'location') openSavedLocation()
  else locationPrivacyOpen.value = true
}
const recent = computed(() => usage.value.recent.map(id => channels.find(item => item.id === id)).filter((item): item is Channel => Boolean(item)))
const officialAction: Record<string, string> = {
  'legal-12348': '打开中国法律服务网',
  'consumer-complaint': '前往消费投诉入口',
  'market-report': '前往市场监管举报入口',
  'online-information': '打开网络举报入口',
  'discipline-12388': '打开纪检监察举报入口',
  'petition-online': '打开网上信访入口'
}
const officialLabel = computed(() => selected.value ? officialAction[selected.value.id] || '打开官方入口' : '打开官方入口')
const activeCategory = computed(() => selected.value ? lookupCategory(selected.value.id) : undefined)
const nearbyHeading = computed(() => activeCategory.value ? directoryHeadings[activeCategory.value] : '')
const nearbyChoiceKey = 'civic-guide:nearby-choice:v1'
type NearbyChoice = 'unset' | 'consented' | 'device' | 'manual' | 'skipped'
type LocationAction = 'consent' | 'locate' | 'edit' | 'done'
const nearbyChoice = ref<NearbyChoice>('unset')
const nearbyAllowed = computed(() => nearbyChoice.value === 'consented' || nearbyChoice.value === 'device' || nearbyChoice.value === 'manual')
const locationDialog = ref(false)
const locationTriggerId = ref('civic-home-location')
const locationPrivacyOpen = ref(false)
let homeLocationInitialized = false
const editingFromHome = ref(false)
let showLocationAfterDetail = false
let showPickerAfterLocation = false
const {
  chosen, located, directory, locating, loading: nearbyLoading, connection, mayLocate, locationError, lookupError, editing,
  query: originQuery, searchStatus, originName, originAddress, positionText, suggestions,
  facilityQuery, searchPending, searchFacilities, loadMore, loadingMore, moreError, selectMapPoint,
  clearLookup, refresh, locate, expireDevicePosition, onEnter, startEdit, cancelEdit, findOrigins, selectPlace
} = useCivicNearby(() => detailOpen.value ? activeCategory.value : undefined, () => harmonyPrivacyReady.value && nearbyAllowed.value)
watch(() => directory.value?.places, places => { if (places) favoriteStore.reconcile(places) })
onShow(expireDevicePosition)
// #ifdef H5
const checkVisiblePosition = () => { if (!document.hidden) expireDevicePosition() }
onMounted(() => document.addEventListener('visibilitychange', checkVisiblePosition))
onUnmounted(() => document.removeEventListener('visibilitychange', checkVisiblePosition))
// #endif
const locationFromSettings = computed(() => locationTriggerId.value === 'civic-saved-location')
const homeLocationAction = computed<LocationAction>(() => {
  if (!nearbyAllowed.value && (locationFromSettings.value || !mayLocate.value)) return 'consent'
  // #ifdef MP-WEIXIN
  if (locationFromSettings.value) return 'done'
  // #endif
  if (locationFromSettings.value && !mayLocate.value) return 'done'
  return mayLocate.value ? 'locate' : 'edit'
})
const homeLocationLabel = computed(() => locating.value ? '正在定位' : locationError.value ? '定位未完成，重新定位或手动选点' : '设置附近服务位置')
const remindLocation = computed(() => !locationDialog.value && !editing.value && !locating.value && (nearbyChoice.value === 'skipped' || Boolean(locationError.value)))
function saveNearbyChoice(choice: NearbyChoice) {
  nearbyChoice.value = choice
  try { uni.setStorageSync(nearbyChoiceKey, choice) } catch { /* This session still works. */ }
}
function openHomeLocation(triggerId = 'civic-home-location') {
  locationTriggerId.value = triggerId
  locationDialog.value = true
}
function loadHomeLocationChoice() {
  if (!harmonyPrivacyReady.value || !lookupEndpoint || homeLocationInitialized) return
  homeLocationInitialized = true
  try {
    const saved = uni.getStorageSync(nearbyChoiceKey)
    nearbyChoice.value = saved === 'allowed' ? 'consented' : saved === 'consented' || saved === 'device' || saved === 'manual' || saved === 'skipped' ? saved : 'unset'
  } catch { /* Treat unavailable storage as a first visit. */ }
  if (!nearbyAllowed.value) openHomeLocation()
  // #ifdef H5
  else void locateWithGrantedBrowserPermission()
  // #endif
}
// #ifdef H5
let checkingBrowserPermission = false
async function locateWithGrantedBrowserPermission() {
  const canTry = () => harmonyPrivacyReady.value && (nearbyChoice.value === 'device' || nearbyChoice.value === 'consented') &&
    !located.value && !locating.value && !editing.value && !locationError.value
  if (checkingBrowserPermission || !canTry() || typeof navigator === 'undefined' || !navigator.permissions) return
  checkingBrowserPermission = true
  try {
    const { state } = await navigator.permissions.query({ name: 'geolocation' })
    if (state === 'granted' && canTry()) void locate()
  } catch { /* Without a readable grant, wait for the user's explicit tap. */ }
  finally { checkingBrowserPermission = false }
}
// #endif
onMounted(loadHomeLocationChoice)
watch(harmonyPrivacyReady, ready => { if (ready) loadHomeLocationChoice() })
function useHomeLocation(action: LocationAction) {
  if (action === 'consent') {
    saveNearbyChoice('consented')
    // #ifdef H5
    void locateWithGrantedBrowserPermission()
    // #endif
  } else if (action === 'locate') getCurrentLocation(true)
  showPickerAfterLocation = action === 'edit'
  locationDialog.value = false
}
function onHomeLocationClose() {
  if (!showPickerAfterLocation) return
  showPickerAfterLocation = false
  editingFromHome.value = true
  startEdit()
}
function skipHomeLocation() {
  if (!nearbyAllowed.value) saveNearbyChoice('skipped')
}
function goToHomeLocation() {
  showLocationAfterDetail = true
  detailOpen.value = false
}
function onDetailLeave() {
  if (!showLocationAfterDetail) return
  showLocationAfterDetail = false
  switchHomeView('services')
  openHomeLocation()
}
function getCurrentLocation(consentConfirmed = false) {
  if ((!nearbyAllowed.value && !consentConfirmed) || !mayLocate.value || locating.value) return
  saveNearbyChoice('device')
  void locate()
}
async function enterServiceDetail() {
  await onEnter()
  // #ifdef H5
  if (detailOpen.value && activeCategory.value && connection.value === 'ready') void locateWithGrantedBrowserPermission()
  // #endif
}
function locateFromServiceDetail() {
  if (!nearbyAllowed.value) goToHomeLocation()
  else if (mayLocate.value) getCurrentLocation()
  else editDetailLocation()
}
function editDetailLocation() {
  editingFromHome.value = false
  startEdit()
}
function confirmManualLocation(point: Parameters<typeof selectMapPoint>[0]) {
  if (!nearbyAllowed.value) return
  saveNearbyChoice('manual')
  selectMapPoint(point)
}
function confirmManualPlace(place: Parameters<typeof selectPlace>[0]) {
  if (!nearbyAllowed.value) return
  saveNearbyChoice('manual')
  selectPlace(place)
}
function openSavedLocation() {
  openHomeLocation('civic-saved-location')
}
function withdrawNearby() {
  saveNearbyChoice('skipped')
  locationPrivacyOpen.value = false
  clearLookup()
  chosen.value = undefined
}
const refreshingNearby = ref(false)
async function refreshNearby() {
  expireDevicePosition()
  if (refreshingNearby.value || !located.value || nearbyLoading.value || editing.value) return
  refreshingNearby.value = true
  try { await refresh() } finally { refreshingNearby.value = false }
}
const isMedical = computed(() => activeCategory.value === 'medical')
const canObserveMedicalTail = computed(() => Boolean(detailOpen.value && nearbyHeading.value && !editing.value &&
  directory.value?.nextCursor && !nearbyLoading.value && !loadingMore.value && !lookupError.value && !moreError.value &&
  !searchPending.value))
// #ifdef H5
const medicalTail = ref<HTMLElement | { $el?: HTMLElement }>()
// Scrolltolower does not fire when a short list cannot scroll.
watch([medicalTail, canObserveMedicalTail, directory], ([tail, ready], _, onCleanup) => {
  const element = tail instanceof HTMLElement ? tail : tail?.$el
  if (!ready || !element || typeof IntersectionObserver === 'undefined') return
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) void loadMore()
  })
  observer.observe(element)
  onCleanup(() => observer.disconnect())
}, { flush: 'post' })
// #endif
// #ifdef APP && VUE3-VAPOR
type MedicalRect = { top: number; bottom: number; height: number }
type MedicalElement = { getBoundingClientRectAsync(): Promise<MedicalRect> | null }
watch([canObserveMedicalTail, directory], async ([ready], _, onCleanup) => {
  if (!ready) return
  let cancelled = false
  onCleanup(() => { cancelled = true })
  const getElement = (uni as unknown as { getElementById?: (id: string) => MedicalElement | null }).getElementById
  try {
    const [body, tail] = await Promise.all([
      getElement?.('civic-medical-viewport')?.getBoundingClientRectAsync(),
      getElement?.('civic-medical-tail')?.getBoundingClientRectAsync()
    ])
    if (!cancelled && canObserveMedicalTail.value && body && tail && body.height > 0 && tail.height > 0 &&
        tail.bottom >= body.top && tail.bottom <= body.bottom + 1) void loadMore()
  } catch { /* Native scrolltolower remains available if layout cannot be measured. */ }
}, { flush: 'post' })
// #endif
const identifying = computed(() => connection.value === 'checking' || locating.value || (nearbyLoading.value && !originName.value))
const hadLongList = ref(false)
const facilityKeyboard = ref(0)
const facilityFocused = ref(false)
watch([detailOpen, activeCategory, located], () => {
  hadLongList.value = false
  facilityKeyboard.value = 0
  facilityFocused.value = false
})
watch(() => directory.value?.places.length, count => { if (count && count >= 3) hadLongList.value = true })
// Fit short lists and outages to their content; don't move the search field as a long list refreshes.
const tallDetail = computed(() => Boolean(nearbyHeading.value && located.value && !editing.value && (
  (directory.value?.places.length || 0) >= 3 ||
  (hadLongList.value && (searchPending.value || nearbyLoading.value || facilityFocused.value || facilityKeyboard.value > 0))
)))
function clearFacilitySearch() {
  facilityQuery.value = ''
  searchFacilities('')
}

watch(detailOpen, open => {
  if (!open) clearLookup(true)
}, { flush: 'sync' })

function copyPosition() {
  if (!positionText.value) return
  uni.setClipboardData({
    data: positionText.value,
    success: () => uni.showToast({ title: '位置已复制', icon: 'none' }),
    fail: () => uni.showToast({ title: '未能复制，请重试', icon: 'none' })
  })
}

// #ifdef APP
async function openOfficial(url: string) {
  try { await openNativeWebsite(url) }
  catch { copyText(url) }
}
// #endif
const searching = computed(() => query.value.trim().length > 0)
const results = computed(() => searchDirectory(query.value, category.value, item => tiles[item.id]?.label, arrangedDirectory(directoryOrder.value)))
const orderRows = computed(() => arrangedDirectory(orderDraft.value).filter(item => item.group !== 'emergency'))
function orderName(item: Channel) { return tiles[item.id]?.label || item.name }
function openOrder() {
  orderDraft.value = [...directoryOrder.value]
  orderSelected.value = -1
  orderAnnouncement.value = ''
  orderOpen.value = true
}
function moveOrder(from: number, to: number) {
  const order = [...orderDraft.value], id = order[from]
  if (!id || from === to || to < 0 || to >= order.length) return
  order.splice(from, 1)
  order.splice(to, 0, id)
  if (!saveDirectoryOrder(order)) {
    uni.showToast({ title: '没能保存顺序，请重试', icon: 'none' })
    return
  }
  orderDraft.value = order
  directoryOrder.value = order
  orderSelected.value = -1
  const channel = channels.find(item => item.id === id)
  orderAnnouncement.value = (channel ? orderName(channel) : '') + '已移至第 ' + (to + 1) + ' 位'
}
const orderDrag = useMediaReorder({
  root: () => orderRoot.value, enabled: () => orderOpen.value, count: () => orderRows.value.length,
  itemSelector: '.civic-sort-tile', handleSelector: '.civic-sort-tile[data-reorder-index]',
  holdMouse: true, previewInsert: true, swap: moveOrder
})
watch(orderDrag.dragging, active => { if (active) orderSelected.value = -1 })
function chooseOrderTile(index: number) {
  if (!orderDrag.allowClick() || orderDrag.dragging.value) return
  if (orderSelected.value < 0) {
    orderSelected.value = index
    const item = orderRows.value[index]
    orderAnnouncement.value = item ? '已选择' + orderName(item) + '，可点按目标位置' : ''
  } else if (orderSelected.value === index) {
    orderSelected.value = -1
    orderAnnouncement.value = '已取消选择'
  } else moveOrder(orderSelected.value, index)
}
function reset() {
  query.value = ''
  category.value = 'all'
  // Recreate the input because Uni H5 can retain its native value on programmatic clear.
  searchReset.value++
}

function openDetail(item: Channel, trigger = 'channel-' + item.id) {
  detailTrigger.value = trigger
  selected.value = item
  usage.value = recordView(usage.value, item)
  saveUsage(usage.value)
  detailOpen.value = true
}

function clearUsage() {
  if (recentOpen.value) savedFocusAfterConfirm = 'recent'
  usage.value = emptyUsage()
  saveUsage(usage.value)
}

function restoreSavedSheetFocus() {
  const view = savedFocusAfterConfirm
  savedFocusAfterConfirm = undefined
  // #ifdef H5
  if ((view === 'favorites' && favoritesOpen.value) || (view === 'recent' && recentOpen.value)) {
    document.getElementById('civic-saved-' + view + '-scroll')?.closest('[role="dialog"]')
      ?.querySelector<HTMLElement>('.mobile-sheet__close')?.focus({ preventScroll: true })
  }
  // #endif
}

function callNumber(number?: string) {
  if (number) void dialOrOfferCopy(number)
}

function copyText(value?: string, successLabel = '链接已复制') {
  if (!value) return
  uni.setClipboardData({
    data: value,
    success: () => uni.showToast({ title: successLabel, icon: 'none' }),
    fail: () => uni.showToast({ title: '未能复制，请重试', icon: 'none' })
  })
}
</script>

<template>
  <MobileWorkspace v-if="harmonyPrivacyReady" appearance-managed container-class="mobile-page mobile-directory" scroll-body-id="civic-scroll" protect-weixin-capsule>
    <!-- #ifdef MP-WEIXIN -->
    <template #header>
      <view class="civic-wechat-clearance" aria-hidden="true" />
    </template>
    <!-- #endif -->
    <!-- #ifdef APP && VUE3-VAPOR -->
    <view class="civic-native-clearance" aria-hidden="true" />
    <!-- #endif -->
    <view v-if="homeView === 'services'" class="civic-frame">
      <view id="civic-view-top-services" class="civic-view-top" aria-hidden="true" />
      <MobileSearch
        v-model="query" :key="searchReset" class="civic-home-search" name="channel-search" label="搜索公共服务"
        placeholder="搜号码或关键词" action-label="" live
      >
        <template #trailing>
          <MobileAction v-if="lookupEndpoint && !located" id="civic-home-location" class="civic-home-location" variant="link"
            :aria-label="homeLocationLabel" :aria-busy="locating" :disabled="locating" @click="openHomeLocation()">
            <view class="civic-location-symbol" :class="{ 'civic-location-pulse': remindLocation }" aria-hidden="true">
              <MobileIcon name="location" size="23px" tone="accent" />
            </view>
          </MobileAction>
        </template>
      </MobileSearch>
      <view class="civic-category" role="group" aria-label="服务分类">
        <MobileAction v-for="tab in directoryTabs" :key="tab.value" class="civic-category-tab"
          :class="{ 'civic-category-tab--active': category === tab.value }"
          :aria-pressed="category === tab.value" aria-controls="civic-directory-results" wrap
          @click="category = tab.value">
          <text class="civic-category-label" :class="{ 'civic-category-label--active': category === tab.value }">{{ tab.label }}</text>
        </MobileAction>
      </view>
      <view v-if="results.length" id="civic-directory-results" class="civic-grid" role="region" aria-label="公共服务入口">
        <MobileAction
          v-for="item in results" :id="'channel-' + item.id" :key="item.id" class="civic-tile" wrap
          :aria-label="item.name + (item.phone ? ' ' + item.phone : '') + '，查看详情'"
          @click="openDetail(item)"
        >
          <view class="civic-tile-icon" :class="'civic-tile-icon--' + item.group">
            <MobileIcon :name="tiles[item.id]?.icon || groupIcon[item.group]" :size="item.id === 'fire-119' ? '23px' : '25px'" :color="groupColor[item.group]" />
          </view>
          <text class="civic-tile-label">{{ tiles[item.id]?.label || item.name }}</text>
          <text class="civic-tile-number" :class="{ 'civic-tile-number--urgent': item.group === 'emergency' }">
            {{ tiles[item.id]?.badge || item.phone || '官网' }}
          </text>
        </MobileAction>
      </view>
      <MobileEmptyState
        v-else id="civic-directory-results" class="civic-empty" icon="search" title="没找到匹配的渠道"
        show-actions
      >
        <MobileAction v-if="searching && category !== 'all'" variant="link" @click="category = 'all'">在全部分类中搜索</MobileAction>
        <MobileAction v-else variant="link" @click="reset">查看全部服务</MobileAction>
      </MobileEmptyState>
    </view>

    <CivicSavedView v-else :recent-count="recent.length" :favorite-count="favorites.length"
      :has-location-lookup="Boolean(lookupEndpoint)" @open="openSavedView">
      <!-- #ifdef APP-HARMONY -->
      <template #hosted-privacy>
        <MobileAction class="mobile-directory-row civic-privacy-setting" wrap @click="openHostedPrivacy">
          <text class="mobile-directory-row__title">查看隐私政策</text>
          <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
        </MobileAction>
        <MobileAction class="mobile-directory-row civic-privacy-setting" wrap @click="confirmPrivacyWithdrawal = true">
          <text class="mobile-directory-row__title">撤回隐私政策同意</text>
          <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
        </MobileAction>
      </template>
      <!-- #endif -->
    </CivicSavedView>

    <template #overlay>
      <MobileBottomNav :active="homeView" :items="homeNav" in-place @navigate="switchHomeView" />
      <CivicLocationDialogs v-model:location="locationDialog" v-model:privacy="locationPrivacyOpen"
        :allowed="nearbyAllowed" :action="homeLocationAction" :location-error="locationError" :from-settings="locationFromSettings"
        @skip="skipHomeLocation" @use="useHomeLocation" @after-close="onHomeLocationClose"
        @withdraw="withdrawNearby" />
      <MobileBottomSheet v-model="favoritesOpen" title="常用机构" close-label="关闭常用机构"
        trigger-id="civic-saved-favorites" body-id="civic-saved-favorites-scroll">
        <CivicFavoriteInstitutions :items="favorites" @dial="callNumber" @remove="requestRemoveFavorite" @confirm-number="favoriteStore.confirmNumber" />
      </MobileBottomSheet>
      <MobileBottomSheet v-model="recentOpen" title="最近浏览" close-label="关闭最近浏览"
        trigger-id="civic-saved-recent" body-id="civic-saved-recent-scroll" @after-leave="onRecentLeave">
        <CivicRecentHistory :recent="recent" :icon-for="iconForChannel" :group-colors="groupColor" @open="selectRecent" @clear="confirmClear = true" />
      </MobileBottomSheet>
      <MobileBottomSheet v-model="orderOpen" title="首页排序" close-label="完成排序" trigger-id="civic-order" body-id="civic-order-scroll">
        <template #toolbar>
          <view class="civic-order-intro">
            <text class="civic-order-caption">长按图标拖动，紧急号码位置固定。</text>
            <text class="civic-order-a11y" role="status" aria-live="polite">{{ orderAnnouncement }}</text>
          </view>
        </template>
        <view v-if="orderOpen" id="civic-sort-grid" ref="orderRoot" class="civic-sort-grid"
          role="group" aria-label="可调整的服务">
          <view v-for="(item, index) in orderRows" :key="item.id" class="civic-sort-tile"
            :id="'sort-' + item.id" :data-reorder-index="index" :style="orderDrag.style(index)"
            :class="{ 'civic-sort-tile--dragging': orderDrag.from.value === index, 'civic-sort-tile--settling': orderDrag.settling.value }"
            @touchstart="orderDrag.touchStart(index, $event)" @touchmove="orderDrag.touchMove"
            @touchend="orderDrag.end" @touchcancel="orderDrag.cancel"
            @keydown="orderDrag.key(index, $event)">
            <MobileAction class="civic-sort-action" wrap
              :class="{ 'civic-sort-action--active': orderDrag.from.value === index || orderSelected === index, 'civic-sort-action--dragging': orderDrag.from.value === index }"
              :aria-label="orderName(item) + '，长按拖动，或点按选择再点目标位置'"
              :aria-pressed="orderSelected === index" @click="chooseOrderTile(index)">
              <view class="civic-sort-icon" :class="'civic-tile-icon--' + item.group">
                <MobileIcon :name="tiles[item.id]?.icon || groupIcon[item.group]" size="23px" :color="groupColor[item.group]" />
              </view>
              <text class="civic-sort-label">{{ orderName(item) }}</text>
            </MobileAction>
          </view>
        </view>
      </MobileBottomSheet>
      <MobileBottomSheet
        v-model="detailOpen" :title="selected?.name || '渠道详情'" close-label="关闭详情"
        :trigger-id="detailTrigger" :tall="tallDetail" :keyboard-height="facilityKeyboard"
        :body-id="nearbyHeading ? 'civic-medical-viewport' : undefined"
        :refreshable="Boolean(located && !editing && !locating)" :refreshing="refreshingNearby"
        @after-enter="enterServiceDetail" @after-leave="onDetailLeave" @refresh="refreshNearby" @reach-bottom="!lookupError && loadMore()"
      >
        <template v-if="selected?.group === 'emergency' && selected.phone" #toolbar>
          <view class="civic-urgent">
            <MobileAction class="civic-urgent-call" @click="callNumber(selected.phone)">
              <MobileIcon name="phone" size="18px" color="var(--mobile-directory-on-danger)" />
              <text class="civic-urgent-call-label">拨打 {{ selected.phone }}</text>
            </MobileAction>
          </view>
        </template>
        <view v-if="selected" class="civic-detail">
          <view v-if="selected.group !== 'emergency'" class="civic-detail-section civic-primary">
            <text class="civic-detail-text">{{ selected.summary }}</text>
            <view class="civic-contact civic-contact--primary">
              <MobileAction v-if="selected.phone" class="civic-dial" @click="callNumber(selected.phone)">
                <MobileIcon name="phone" size="17px" color="var(--mobile-directory-info)" />
                <text class="civic-dial-text">拨打 {{ selected.phone }}</text>
              </MobileAction>
              <!-- #ifdef H5 -->
              <a v-if="selected.url" class="civic-link civic-official" :href="selected.url" target="_blank" rel="noopener noreferrer">{{ officialLabel }} ↗</a>
              <!-- #endif -->
              <!-- #ifdef APP -->
              <MobileAction v-if="selected.url" variant="link" @click="openOfficial(selected.url)">{{ officialLabel }}</MobileAction>
              <!-- #endif -->
              <!-- #ifdef MP-WEIXIN -->
              <MobileAction v-if="selected.url" class="civic-link civic-official" variant="link" @click="copyText(selected.url)">复制{{ officialLabel.replace(/^(打开|前往)/, '') }}链接</MobileAction>
              <!-- #endif -->
            </view>
          </view>
          <view v-if="selected.onlineContacts?.length" class="civic-detail-section civic-online">
            <text class="civic-detail-label" role="heading" aria-level="3">其他官方渠道</text>
            <view v-for="route in selected.onlineContacts" :key="route.kind + route.name" class="civic-online-row">
              <view class="civic-online-info">
                <text class="civic-online-kind">{{ route.kind }} · {{ route.name }}</text>
                <text class="civic-source-meta">{{ route.instruction }}</text>
              </view>
              <MobileAction class="civic-plain-action civic-online-copy" variant="link"
                :aria-label="'复制' + (route.kind === '举报邮箱' ? '邮箱 ' : '搜索词 ') + route.name"
                @click="copyText(route.name, route.kind === '举报邮箱' ? '邮箱已复制' : '搜索词已复制')">复制</MobileAction>
            </view>
          </view>
          <view v-if="activeCategory" class="civic-detail-section civic-position">
            <MobileEmptyState v-if="connection === 'off'" density="compact" icon="location" title="附近查询暂不可用" :show-actions="Boolean(lookupEndpoint)">
              <MobileAction v-if="lookupEndpoint" class="civic-plain-action civic-origin-action" variant="link" @click="onEnter">重新连接</MobileAction>
            </MobileEmptyState>
            <MobileEmptyState v-else-if="connection === 'ready' && !located && !locating && !editing" density="compact" icon="location"
              :title="locationError ? '定位未完成' : '尚未获取位置'" :description="locationError || undefined" show-actions>
              <MobileAction class="civic-plain-action civic-origin-action" variant="link" @click="locateFromServiceDetail">
                {{ !nearbyAllowed ? '开启位置服务' : mayLocate ? (locationError ? '重新定位' : '使用当前位置') : '设置查询地点' }}
              </MobileAction>
              <MobileAction v-if="locationError && nearbyAllowed && mayLocate" class="civic-plain-action civic-origin-action" variant="link" @click="editDetailLocation">选择地点</MobileAction>
            </MobileEmptyState>
            <view v-else class="civic-position-row">
              <MobileIcon class="civic-position-pin" name="location" size="20px" tone="accent" />
              <view class="civic-position-info" aria-live="polite">
                <text v-if="located" class="civic-position-caption">{{ chosen ? '选定位置' : directory?.landmark?.relation === 'nearby' ? '当前位置附近的地标' : '当前位置' }}</text>
                <text v-if="originName" class="civic-position-address">{{ originName }}</text>
                <MobileSkeleton v-else-if="identifying" class="civic-position-skeleton" label="正在识别位置" row="text" bare />
                <text v-else class="civic-position-address">
                  {{ located ? '已定位，地名暂未识别' : '正在获取位置' }}
                </text>
                <text v-if="originAddress" class="civic-source-meta">{{ originAddress }}</text>
                <text v-if="!chosen && directory?.landmark?.relation === 'nearby'" class="civic-source-meta">
                  距地标约 {{ displayDistance(directory.landmark.distanceM) }}
                </text>
              </view>
              <view v-if="connection === 'ready' && located" class="civic-origin-actions">
                <MobileAction v-if="positionText && !editing" class="civic-plain-action civic-origin-action" variant="link" @click="copyPosition" aria-label="复制位置">复制</MobileAction>
                <MobileAction v-if="!editing" id="civic-edit-position" class="civic-plain-action civic-origin-action" variant="link" @click="editDetailLocation">
                  更换地点
                </MobileAction>
                <MobileAction v-else class="civic-plain-action civic-origin-action" variant="link" @click="cancelEdit">取消</MobileAction>
              </view>
            </view>
          </view>
          <view v-if="nearbyHeading && !editing && connection === 'ready' && (located || locating)" class="civic-detail-section civic-nearby">
            <MobileSearch v-if="located" class="civic-facility-search" v-model="facilityQuery"
              name="civic-facility-search" :label="isMedical ? '搜索医院和急诊' : '搜索' + nearbyHeading"
              :placeholder="isMedical ? '搜医院或专科关键词' : '搜机构名称或地址'"
              :maxlength="45" live :debounce="500" action-label="" @search="searchFacilities" @keyboard="facilityKeyboard = $event"
              @focusin="facilityFocused = true" @focusout="facilityFocused = false" />
            <CivicNearbyList :heading="nearbyHeading" :directory="directory" :medical="isMedical"
              :emergency="selected.group === 'emergency'" :searching="searchPending || (nearbyLoading && !refreshingNearby)"
              :locating="locating" :search-query="facilityQuery" :error="lookupError" :loading-more="loadingMore"
              :more-error="moreError" :favorite-ids="favoriteIds" @dial="callNumber" @favorite="toggleFavorite"
              @retry="refresh()" @clear-search="clearFacilitySearch" @load-more="loadMore" @copy-source="copyText($event, '来源链接已复制')">
              <!-- #ifdef H5 -->
              <view v-if="directory?.nextCursor" ref="medicalTail" class="civic-medical-tail" aria-hidden="true" />
              <!-- #endif -->
              <!-- #ifdef APP && VUE3-VAPOR -->
              <view v-if="directory?.nextCursor" id="civic-medical-tail" class="civic-medical-tail" aria-hidden="true" />
              <!-- #endif -->
            </CivicNearbyList>
          </view>
          <view v-else-if="activeCategory && !nearbyHeading && lookupError" class="civic-contact">
            <text class="civic-source-meta" aria-live="polite">{{ lookupError }}</text>
            <MobileAction class="civic-plain-action" variant="link" @click="refresh()">重试</MobileAction>
          </view>
          <template v-if="selected.group !== 'emergency'">
            <view class="civic-detail-section civic-guide">
              <text class="civic-detail-label" role="heading" aria-level="3">适用范围</text>
              <text class="civic-detail-text">{{ selected.scope }}</text>
              <text v-if="selected.contactNotes && selected.contactNotes !== selected.scope" class="civic-source-meta">{{ selected.contactNotes }}</text>
            </view>
            <view class="civic-source">
              <text class="civic-source-meta">{{ selected.sourceName }} · 核验 {{ selected.verifiedOn }}</text>
              <!-- #ifdef H5 -->
              <a class="civic-link" :href="selected.sourceUrl" target="_blank" rel="noopener noreferrer">查看官方来源 ↗</a>
              <!-- #endif -->
              <!-- #ifndef H5 -->
              <MobileAction class="civic-link" variant="link" @click="copyText(selected.sourceUrl)">复制官方来源</MobileAction>
              <!-- #endif -->
            </view>
          </template>
        </view>
      </MobileBottomSheet>
      <CivicLocationPicker v-if="editing" v-model:query="originQuery" :point="located"
        :places="suggestions"
        :search-status="searchStatus" :searching="searchStatus === '正在搜索地点…'"
        :trigger-id="editingFromHome ? locationTriggerId : 'civic-edit-position'" @search="findOrigins" @select="confirmManualPlace" @pick="confirmManualLocation" @close="cancelEdit" />
      <MobileConfirmDialog v-model="confirmRemoveFavorite" title="移除常用机构？"
        :message="favoriteToRemove?.name" cancel-text="取消" confirm-text="确认移除"
        @cancel="favoriteToRemove = undefined" @confirm="removeConfirmedFavorite" @after-close="restoreSavedSheetFocus" />
      <MobileConfirmDialog v-model="confirmClear" title="清空浏览记录？"
        message="只清空本设备上的浏览历史，不影响首页排序。" confirm-text="清空" @confirm="clearUsage" @after-close="restoreSavedSheetFocus" />
      <!-- #ifdef APP-HARMONY -->
      <MobileConfirmDialog v-model="confirmPrivacyWithdrawal" title="撤回隐私政策同意？"
        message="撤回后将停止使用应用服务。重新打开应用时，可再次阅读并选择是否同意。已发送的信息不能通过撤回操作收回。"
        cancel-text="取消" confirm-text="确认撤回" @confirm="withdrawHostedPrivacy" />
      <!-- #endif -->
    </template>
  </MobileWorkspace>
  <!-- #ifdef APP-HARMONY -->
  <view v-else class="civic-privacy-wait">
    <text class="civic-privacy-wait-title">隐私声明</text>
    <text class="civic-privacy-wait-copy">{{ privacyStatus === 'checking' ? '正在检查隐私声明…' : privacyStatus === 'unavailable' ? '隐私声明暂不可用，请稍后重试。' : '请先阅读并同意隐私声明，再使用民生路标。' }}</text>
    <button v-if="privacyStatus !== 'checking'" class="civic-privacy-wait-button" :disabled="privacyRequesting" @click="requestHostedPrivacy">{{ privacyRequesting ? '正在处理…' : privacyStatus === 'unavailable' ? '重试' : '查看并确认' }}</button>
  </view>
  <!-- #endif -->
</template>

<style>
/* #ifdef APP-HARMONY */
.civic-privacy-wait { display: flex; flex-direction: column; padding: 80px 24px 24px; gap: 16px; }
.civic-privacy-wait-title { font-size: var(--mobile-type-title, 20px); font-weight: 700; }
.civic-privacy-wait-copy { font-size: var(--mobile-type-body, 16px); line-height: 1.5; }
.civic-privacy-wait-button { min-height: 44px; }
/* #endif */
.civic-frame {
  width: 100%; max-width: var(--mobile-workspace-max-width); box-sizing: border-box; align-self: center;
  padding: var(--mobile-directory-space-4) var(--mobile-workspace-inset, 16px) calc(var(--mobile-nav-height, 64px) + var(--mobile-directory-space-6));
  /* #ifndef APP */
  margin: 0 auto;
  /* #endif */
}
.civic-view-top { height: 1px; flex-shrink: 0; }
/* #ifdef APP && VUE3-VAPOR */
.civic-native-clearance { height: var(--mobile-safe-top, 0px); flex-shrink: 0; }
/* #endif */
/* #ifdef MP-WEIXIN */
.civic-wechat-clearance { height: var(--mobile-capsule-top); }
.civic-frame { padding-top: var(--mobile-directory-space-2); }
/* #endif */
.civic-saved { display: flex; flex-direction: column; }
.civic-privacy-setting { min-height: 44px; }
.civic-order-intro { display: flex; flex-direction: column; padding: 0 2px; }
.civic-order-caption { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.45; }
.civic-order-a11y { position: absolute; width: 1px; height: 1px; overflow: hidden; }
.civic-sort-grid { width: 100%; padding: 4px 12px 16px; box-sizing: border-box; display: flex; flex-direction: row; flex-wrap: wrap; }
.civic-sort-tile { position: relative; box-sizing: border-box; width: 25%; min-width: 0; padding: 3px; transition: transform 170ms cubic-bezier(.2,.72,.3,1); }
.civic-sort-tile--dragging, .civic-sort-tile--settling { transition: none; }
.civic-sort-action.mobile-action { display: flex; flex-direction: column; justify-content: flex-start; align-items: center;
  width: 100%; min-height: 66px; margin: 0; padding: 5px 2px; border-radius: 10px; background-color: transparent; }
.civic-sort-action--active.mobile-action { background-color: var(--mobile-directory-subtle); }
.civic-sort-icon { width: 30px; height: 30px; display: flex; flex-direction: row; align-items: center; justify-content: center; margin-bottom: 4px; }
.civic-sort-label { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-label, 13px); line-height: 1.35; font-weight: 650; text-align: center; }
/* #ifdef H5 */
.civic-sort-grid { overflow-anchor: none; }
.civic-saved .mobile-directory-row__title { overflow-wrap: anywhere; }
.civic-sort-tile { -webkit-touch-callout: none; user-select: none; }
.civic-sort-action--dragging.mobile-action { box-shadow: 0 6px 18px rgba(23, 50, 42, .18); cursor: grabbing; transform: scale(1.03); }
@media (min-width: 620px) and (max-height: 500px) { .civic-sort-tile { width: 16.6667%; } }
.civic-sort-label { overflow-wrap: anywhere; }
@media (max-width: 360px) {
  .civic-sort-grid { padding-inline: 8px; }
  .civic-sort-tile { padding-inline: 2px; }
  .civic-sort-action.mobile-action { padding-inline: 0; }
}
.civic-sort-action.mobile-action:focus-visible {
  outline: 2px solid var(--mobile-workspace-focus); outline-offset: -2px;
}
@media (prefers-reduced-motion: reduce) {
  .civic-sort-tile { transition: none; }
  .civic-sort-action--dragging.mobile-action { transform: none; }
}
/* #endif */
.civic-source-meta { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.55; }
.civic-category {
  display: flex; flex-direction: row; flex-wrap: wrap; box-sizing: border-box;
  margin-top: var(--mobile-directory-space-2);
  border-bottom: 1px solid var(--mobile-workspace-line);
}
.civic-category-tab.mobile-action {
  display: flex; flex-direction: row; align-items: center; justify-content: center;
  flex-grow: 1; flex-shrink: 1; flex-basis: var(--mobile-directory-touch);
  min-width: var(--mobile-directory-touch); min-height: var(--mobile-directory-touch);
  box-sizing: border-box; margin: 0; padding: 4px 2px; border: 0; border-radius: 0;
  border-bottom-width: 3px; border-bottom-style: solid; border-bottom-color: transparent;
  background-color: transparent; text-align: center;
}
.civic-category-tab--active.mobile-action { border-bottom-color: var(--mobile-directory-focus); }
.civic-category-label { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-label); font-weight: 600; line-height: 1.35; }
.civic-category-label--active { color: var(--mobile-directory-focus); font-weight: 750; }
/* #ifdef H5 */
.civic-category-tab.mobile-action { flex-basis: max(var(--mobile-directory-touch), 2.75rem); }
.civic-category-tab.mobile-action:focus-visible { outline: 2px solid var(--mobile-workspace-focus); outline-offset: -3px; }
/* #endif */
/* #ifdef MP-WEIXIN */
.civic-category-tab.mobile-action { flex-basis: max(var(--mobile-directory-touch), calc(var(--mobile-type-label, 13px) * 2 + 12px)); }
/* #endif */
.civic-grid { display: flex; flex-direction: row; flex-wrap: wrap; align-items: stretch; margin-top: var(--mobile-directory-space-3); }
/* #ifdef MP-WEIXIN */
.civic-grid { row-gap: var(--mobile-directory-space-2); }
/* #endif */
.civic-tile.mobile-action {
  display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
  width: 25%; min-width: 0; min-height: 84px; box-sizing: border-box;
  margin: 0; padding: 8px 3px 6px; white-space: normal; text-align: center;
  border: 0; border-radius: 8px;
  color: var(--mobile-workspace-ink); background-color: transparent;
}
.civic-tile-icon {
  display: flex; flex-direction: row; align-items: center; justify-content: center;
  width: 32px; height: 32px; margin-bottom: var(--mobile-directory-space-1);
}
.civic-tile-icon--emergency { color: var(--mobile-directory-danger); }
.civic-tile-icon--service { color: var(--mobile-directory-success); }
.civic-tile-icon--complaint { color: var(--mobile-directory-info); }
.civic-tile-icon--report { color: var(--mobile-directory-notice); }
.civic-tile-icon--petition { color: var(--mobile-directory-info); }
.civic-tile-label { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-label, 13px); line-height: 1.4; font-weight: 650; }
.civic-tile-number { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.35; margin-top: 3px; }
.civic-tile-number--urgent { color: var(--mobile-directory-danger); font-weight: 750; }
.civic-empty { margin-top: 12px; }
.civic-nearby { align-items: stretch; }
.civic-primary { margin-top: 0; }
.civic-contact--primary { gap: var(--mobile-directory-space-2); }
.civic-official { font-weight: 700; }
/* #ifdef H5 || MP-WEIXIN */
.civic-link {
  --mobile-action-link-padding: 0;
  display: inline-flex; align-items: center; justify-content: flex-start; min-height: var(--mobile-directory-touch);
  color: var(--mobile-workspace-accent); font-size: var(--mobile-type-label, 13px); font-weight: 700;
  text-decoration: underline; text-underline-offset: 3px;
}
/* #endif */
.civic-position-row {
  display: flex; flex-direction: row; align-items: flex-start; gap: var(--mobile-directory-space-2); padding: 4px 0;
}
.civic-position-info { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 3px; }
.civic-position-address { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-action, 15px); line-height: 1.45; font-weight: 700; }
.civic-urgent { display: flex; flex-direction: column; }
.civic-urgent-call.mobile-action {
  display: flex; flex-direction: row; align-items: center; justify-content: center; gap: var(--mobile-directory-space-2);
  min-height: 48px; border-radius: 10px;
  color: var(--mobile-directory-on-danger); background-color: var(--mobile-directory-danger-fill); font-weight: 750;
}
.civic-urgent-call-label { color: var(--mobile-directory-on-danger); font-weight: 750; }
.civic-detail { display: flex; flex-direction: column; padding: 0 var(--mobile-directory-space-4) var(--mobile-directory-space-3); }
.civic-detail-section { display: flex; flex-direction: column; margin-top: var(--mobile-directory-space-3); }
.civic-detail-label { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-name, 14px); font-weight: 750; }
.civic-detail-text { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-body, 15px); line-height: 1.55; margin-top: 4px; }
.civic-contact { display: flex; flex-direction: row; align-items: center; flex-wrap: wrap; margin-top: 4px; }
.civic-online { border-top: 1px solid var(--mobile-workspace-line); padding-top: 12px; margin-bottom: 4px; }
.civic-online-row { display: flex; flex-direction: row; align-items: center; margin-top: 8px; min-height: 44px; }
.civic-online-info { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.civic-online-kind { color: var(--mobile-workspace-ink); font-weight: 650; font-size: var(--mobile-type-name, 14px); line-height: 1.45; }
.civic-online-copy.mobile-action { margin-left: 8px; min-width: 44px; flex-shrink: 0; }
.civic-dial.mobile-action {
  display: flex; flex-direction: row; align-items: center; justify-content: center; min-height: 44px;
  padding: 6px 12px; margin: 0 12px 0 0; border-radius: 10px;
  background-color: var(--mobile-directory-subtle); color: var(--mobile-directory-info);
}
.civic-dial-text { margin-left: 6px; color: var(--mobile-directory-info); font-weight: 700; }
.civic-source { display: flex; flex-direction: column; align-items: flex-start; border-top: 1px solid var(--mobile-workspace-line); margin-top: var(--mobile-space-4); padding-top: var(--mobile-space-3); }
/* #ifdef H5 */
.civic-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, max(22%, 3.8rem)), 1fr)); row-gap: var(--mobile-directory-space-2); }
.civic-tile.mobile-action:focus-visible { outline: 2px solid var(--mobile-workspace-focus); outline-offset: -2px; }
@media (hover: hover) {
  .civic-tile.mobile-action:hover .civic-tile-label { color: var(--mobile-workspace-accent); }
}
.civic-tile.mobile-action { width: 100%; height: 100%; margin: 0; }
.civic-tile-label { overflow-wrap: anywhere; }
.civic-tile-number { font-variant-numeric: tabular-nums; }
.civic-detail-text { overflow-wrap: anywhere; }
.civic-link:focus-visible { outline: 2px solid var(--mobile-workspace-focus); outline-offset: 2px; }
@media (min-width: 660px) {
  .civic-home-search { --mobile-workspace-action-height: 48px; }
  .civic-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); row-gap: 12px; }
}
/* #endif */
.civic-position { margin-top: 0; padding: 6px 0 12px; }
.civic-position-pin { color: var(--mobile-workspace-accent); margin-top: 1px; }
.civic-origin-actions { display: flex; flex-direction: row; flex-shrink: 0; gap: 2px; }
.civic-origin-action.mobile-action { min-width: var(--mobile-directory-touch); padding: 0 var(--mobile-directory-space-1); font-size: var(--mobile-type-label, 13px); }
.civic-position-caption { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.4; }
.civic-home-location.mobile-action {
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  width: var(--mobile-directory-touch); height: var(--mobile-directory-touch);
  min-height: var(--mobile-directory-touch); margin: 0; padding: 0;
  color: var(--mobile-workspace-accent); background-color: transparent;
}
.civic-location-symbol { display: flex; align-items: center; justify-content: center; }
.civic-location-pulse { animation: civic-location-pulse 1.8s ease-in-out infinite alternate; }
@keyframes civic-location-pulse {
  from { opacity: .32; }
  to { opacity: 1; }
}
/* #ifdef H5 */
@media (prefers-reduced-motion: reduce) { .civic-location-pulse { animation: none; } }
/* #endif */
.civic-plain-action.mobile-action {
  min-height: 44px; color: var(--mobile-workspace-accent); font-weight: 650;
}
.civic-nearby { border-top: 1px solid var(--mobile-workspace-line); padding-top: 4px; margin-top: 2px; }
.civic-medical-tail { width: 100%; height: 1px; flex-shrink: 0; }
/* #ifdef H5 */
.civic-position-address { overflow-wrap: anywhere; }
/* #endif */
.civic-facility-search { width: 100%; margin: var(--mobile-directory-space-2) 0 var(--mobile-directory-space-1); }
.civic-position-skeleton { --mobile-skeleton-title-width: 62%; --mobile-skeleton-short-width: 44%; }
</style>

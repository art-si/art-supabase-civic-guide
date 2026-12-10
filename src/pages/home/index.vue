<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileBottomSheet from '@mobile-core/components/MobileBottomSheet.vue'
import MobileConfirmDialog from '@mobile-core/components/MobileConfirmDialog.vue'
import MobileEmptyState from '@mobile-core/components/MobileEmptyState.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import MobileSearch from '@mobile-core/components/MobileSearch.vue'
import MobileLoadingStatus from '@mobile-core/components/MobileLoadingStatus.vue'
import MobileSkeleton from '@mobile-core/components/MobileSkeleton.vue'
import MobileWorkspace from '@mobile-core/components/MobileWorkspace.vue'
import MobileBottomNav from '@mobile-core/components/MobileBottomNav.vue'
import { revealControl, type ElementTarget } from '@mobile-core/form-focus'
import { useMediaReorder } from '@mobile-core/media-reorder'
import type { MobileIconName } from '@mobile-core/icons'
import { directoryTabs, searchDirectory, type DirectoryTab } from '@/domain/directory'
import { channels, type Channel } from '@/domain/channels'
import { arrangedDirectory, emptyUsage, readDirectoryOrder, readUsage, recordView, saveDirectoryOrder, saveUsage } from '@/domain/usage'
import { directoryHeadings, displayDistance, lookupCategory, lookupEndpoint } from '@/domain/nearby-lookup'
import { useCivicNearby } from '@/composables/useCivicNearby'
import CivicLocationPicker from '@/components/CivicLocationPicker.vue'
// #ifdef APP
import { openNativeWebsite } from '@mobile-core/external-links'
// #endif

const groupIcon: Record<Channel['group'], MobileIconName> = {
  emergency: 'warning', service: 'support', complaint: 'receipt', report: 'flag', petition: 'message'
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
const query = ref('')
const category = ref<DirectoryTab>('all')
const searchReset = ref(0)
const selected = ref<Channel>()
const detailOpen = ref(false)
const detailTrigger = ref('')
const directoryOrder = ref(readDirectoryOrder())
const orderDraft = ref<string[]>([])
const orderOpen = ref(false)
const orderAnnouncement = ref('')
const orderRoot = ref<ElementTarget>()
const orderSelected = ref(-1)
const usage = ref(readUsage())
const homeView = ref<'services' | 'saved'>('services')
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
const {
  chosen, located, directory, locating, loading: nearbyLoading, connection, mayLocate, locationError, lookupError, editing,
  query: originQuery, searchStatus, originName, originAddress, positionText, suggestions,
  facilityQuery, activeFacilityQuery, searchFacilities, loadMore, loadingMore, moreError, selectMapPoint,
  clearLookup, refresh, locate, onEnter, startEdit, cancelEdit, findOrigins, selectPlace
} = useCivicNearby(() => detailOpen.value ? activeCategory.value : undefined)
const refreshingNearby = ref(false)
async function refreshNearby() {
  if (refreshingNearby.value || !located.value || nearbyLoading.value || editing.value) return
  refreshingNearby.value = true
  try { await refresh() } finally { refreshingNearby.value = false }
}
const isMedical = computed(() => activeCategory.value === 'medical')
const emergencyTypeLabels = { adult: '成人急诊', pediatric: '儿童急诊', general: '急诊' }
const canObserveMedicalTail = computed(() => Boolean(detailOpen.value && nearbyHeading.value && !editing.value &&
  directory.value?.nextCursor && !nearbyLoading.value && !loadingMore.value && !lookupError.value && !moreError.value &&
  facilityQuery.value.trim() === activeFacilityQuery.value))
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

watch(detailOpen, open => {
  if (!open) clearLookup()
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
  clearLookup()
  detailTrigger.value = trigger
  selected.value = item
  usage.value = recordView(usage.value, item)
  saveUsage(usage.value)
  detailOpen.value = true
}

function clearUsage() {
  usage.value = emptyUsage()
  saveUsage(usage.value)
}

function callNumber(number?: string) {
  if (!number) return
  // #ifdef H5
  window.location.href = 'tel:' + number
  // #endif
  // #ifndef H5
  uni.makePhoneCall({ phoneNumber: number })
  // #endif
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
  <MobileWorkspace container-class="mobile-page mobile-directory" scroll-body-id="civic-scroll">
    <view v-if="homeView === 'services'" class="civic-frame">
      <view id="civic-view-top-services" class="civic-view-top" aria-hidden="true" />
      <view class="civic-search-row">
        <view class="civic-search-field">
          <MobileSearch
            v-model="query" :key="searchReset" name="channel-search" label="搜索公共服务"
            placeholder="搜号码或关键词" action-label="" live
          />
        </view>
      </view>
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
            <MobileIcon :name="tiles[item.id]?.icon || groupIcon[item.group]" :size="item.id === 'fire-119' ? '23px' : '25px'" />
          </view>
          <text class="civic-tile-label">{{ tiles[item.id]?.label || item.name }}</text>
          <text class="civic-tile-number" :class="{ 'civic-tile-number--urgent': item.group === 'emergency' }">
            {{ tiles[item.id]?.badge || item.phone || '官网' }}
          </text>
        </MobileAction>
      </view>
      <MobileEmptyState
        v-else id="civic-directory-results" class="civic-empty" icon="search" title="没找到匹配的渠道"
        description="试试「火灾」「公安」或号码，也可以返回查看全部服务。" show-actions
      >
        <MobileAction v-if="searching && category !== 'all'" variant="link" @click="category = 'all'">在全部分类中搜索</MobileAction>
        <MobileAction v-else variant="link" @click="reset">查看全部服务</MobileAction>
      </MobileEmptyState>
    </view>

    <view v-else class="civic-frame civic-saved">
      <view id="civic-view-top-saved" class="civic-view-top" aria-hidden="true" />
      <text class="civic-saved-title" role="heading" aria-level="1">常用</text>
      <MobileAction id="civic-order" class="mobile-directory-row civic-saved-order" wrap aria-label="自定义排序" @click="openOrder">
        <view class="mobile-directory-row__icon civic-saved-order-icon"><MobileIcon name="settings" size="20px" /></view>
        <view class="civic-saved-order-label">
          <text class="mobile-directory-row__title">首页排序</text>
          <text class="civic-saved-meta">长按图标调整位置</text>
        </view>
        <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
      </MobileAction>

      <view class="civic-saved-history-head">
        <text class="civic-saved-heading" role="heading" aria-level="2">最近浏览</text>
        <MobileAction v-if="recent.length" id="civic-clear-history" class="civic-history-clear" variant="link"
          aria-label="清空浏览记录" @click="confirmClear = true">清空记录</MobileAction>
      </view>
      <view v-if="recent.length" class="mobile-directory-history">
        <MobileAction v-for="item in recent" :id="'recent-' + item.id" :key="item.id" class="mobile-directory-row" wrap
          :aria-label="'再次查看' + item.name" @click="openDetail(item, 'recent-' + item.id)">
          <view class="mobile-directory-row__icon" :class="'civic-tile-icon--' + item.group">
            <MobileIcon :name="tiles[item.id]?.icon || groupIcon[item.group]" size="19px" />
          </view>
          <text class="mobile-directory-row__title">{{ item.name }}</text>
          <text class="mobile-directory-row__meta civic-history-number">{{ item.phone || '官网' }}</text>
          <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
        </MobileAction>
      </view>
      <MobileEmptyState v-else icon="time" title="还没有浏览记录" description="从服务页打开的渠道会出现在这里。" />
    </view>

    <template #overlay>
      <MobileBottomNav :active="homeView" :items="homeNav" in-place @navigate="switchHomeView" />
      <MobileBottomSheet v-model="orderOpen" title="首页排序" close-label="完成排序" trigger-id="civic-order" body-id="civic-order-scroll">
        <template #toolbar>
          <view class="civic-order-intro">
            <text class="civic-order-caption">长按图标拖动，紧急号码位置固定。</text>
            <text class="civic-order-a11y" role="status" aria-live="polite">{{ orderAnnouncement }}</text>
          </view>
        </template>
        <view v-if="orderOpen" id="civic-sort-grid" ref="orderRoot" class="civic-sort-grid"
          :class="{ 'civic-sort-grid--settling': orderDrag.settling.value }" role="group" aria-label="可调整的服务">
          <view v-for="(item, index) in orderRows" :key="item.id" class="civic-sort-tile"
            :id="'sort-' + item.id" :data-reorder-index="index" :style="orderDrag.style(index)"
            :class="{ 'civic-sort-tile--dragging': orderDrag.from.value === index, 'civic-sort-tile--selected': orderSelected === index }"
            @touchstart="orderDrag.touchStart(index, $event)" @touchmove="orderDrag.touchMove"
            @touchend="orderDrag.end" @touchcancel="orderDrag.cancel"
            @keydown="orderDrag.key(index, $event)">
            <MobileAction class="civic-sort-action" wrap
              :aria-label="orderName(item) + '，长按拖动，或点按选择再点目标位置'"
              :aria-pressed="orderSelected === index" @click="chooseOrderTile(index)">
              <view class="civic-sort-icon" :class="'civic-tile-icon--' + item.group">
                <MobileIcon :name="tiles[item.id]?.icon || groupIcon[item.group]" size="23px" />
              </view>
              <text class="civic-sort-label">{{ orderName(item) }}</text>
            </MobileAction>
          </view>
        </view>
      </MobileBottomSheet>
      <MobileBottomSheet
        v-model="detailOpen" :title="selected?.name || '渠道详情'" close-label="关闭详情"
        :trigger-id="detailTrigger" :tall="Boolean(nearbyHeading)" :body-id="nearbyHeading ? 'civic-medical-viewport' : undefined"
        :refreshable="Boolean(located && !editing && !locating)" :refreshing="refreshingNearby"
        @after-enter="onEnter" @refresh="refreshNearby" @reach-bottom="!lookupError && loadMore()"
      >
        <template v-if="selected?.group === 'emergency' && selected.phone" #toolbar>
          <view class="civic-urgent">
            <MobileAction class="civic-urgent-call" @click="callNumber(selected.phone)">
              <MobileIcon name="phone" size="18px" />
              <text>拨打 {{ selected.phone }}</text>
            </MobileAction>
          </view>
        </template>
        <view v-if="selected" class="civic-detail">
          <view v-if="selected.group !== 'emergency'" class="civic-detail-section civic-primary">
            <text class="civic-detail-text">{{ selected.summary }}</text>
            <view class="civic-contact">
              <MobileAction v-if="selected.phone" class="civic-dial" @click="callNumber(selected.phone)">
                <MobileIcon name="phone" size="17px" />
                <text class="civic-dial-text">拨打 {{ selected.phone }}</text>
              </MobileAction>
              <!-- #ifdef H5 -->
              <a v-if="selected.url" class="civic-link civic-official" :href="selected.url" target="_blank" rel="noopener noreferrer">{{ officialLabel }} ↗</a>
              <!-- #endif -->
              <!-- #ifdef APP -->
              <MobileAction v-if="selected.url" variant="link" @click="openOfficial(selected.url)">{{ officialLabel }}</MobileAction>
              <!-- #endif -->
              <!-- #ifdef MP-WEIXIN -->
              <MobileAction v-if="selected.url" variant="link" @click="copyText(selected.url)">复制{{ officialLabel.replace(/^(打开|前往)/, '') }}链接</MobileAction>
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
            <view class="civic-position-row">
              <MobileIcon class="civic-position-pin" name="location" size="20px" />
              <view class="civic-position-info" aria-live="polite">
                <text class="civic-position-caption">{{ chosen ? '选定位置' : directory?.landmark?.relation === 'nearby' ? '当前位置附近的地标' : '当前位置' }}</text>
                <text v-if="originName" class="civic-position-address">{{ originName }}</text>
                <MobileSkeleton v-else-if="identifying" class="civic-position-skeleton" label="正在识别位置" row="text" bare />
                <text v-else class="civic-position-address">
                  {{ connection === 'off' ? (lookupEndpoint ? '暂时无法连接地图' : '附近查询暂未开放') : located ? '无法识别地点名称' : '还未获取位置' }}
                </text>
                <text v-if="originAddress" class="civic-source-meta">{{ originAddress }}</text>
                <text v-if="!chosen && directory?.landmark?.relation === 'nearby'" class="civic-source-meta">
                  距地标约 {{ displayDistance(directory.landmark.distanceM) }}
                </text>
              </view>
              <MobileAction v-if="connection === 'off' && lookupEndpoint" variant="link" class="civic-plain-action civic-origin-action" @click="onEnter">重试</MobileAction>
              <view v-if="connection === 'ready'" class="civic-origin-actions">
                <MobileAction v-if="positionText && !editing" class="civic-plain-action civic-origin-action" variant="link" @click="copyPosition" aria-label="复制位置">复制</MobileAction>
                <MobileAction v-if="!editing" id="civic-edit-position" class="civic-plain-action civic-origin-action" variant="link" @click="startEdit">
                  {{ originName ? '编辑' : '手动选地点' }}
                </MobileAction>
                <MobileAction v-else class="civic-plain-action civic-origin-action" variant="link" @click="cancelEdit">取消</MobileAction>
              </view>
            </view>
            <view v-if="!editing && connection === 'ready' && (chosen || !originName || locationError)" class="civic-position-actions">
              <MobileAction v-if="mayLocate && (chosen || !originName) && !locating && !nearbyLoading"
                class="civic-plain-action civic-locate" variant="link" @click="locate">
                {{ locationError ? '重新定位' : '使用当前位置' }}
              </MobileAction>
              <text v-if="locationError" class="civic-source-meta" aria-live="polite">{{ locationError }}</text>
              <text v-else-if="!originName && !locating && !nearbyLoading && !located && mayLocate" class="civic-source-meta">授权后向地图服务查询本次位置，不保存。</text>
            </view>
          </view>
          <view v-if="nearbyHeading && !editing && connection === 'ready'" class="civic-detail-section civic-nearby">
            <MobileSearch v-if="located" class="civic-facility-search" v-model="facilityQuery"
              name="civic-facility-search" :label="isMedical ? '搜索医院和急诊' : '搜索' + nearbyHeading"
              :placeholder="isMedical ? '搜医院或专科关键词' : '搜机构名称或地址'"
              :maxlength="45" live :debounce="500" action-label="" @search="searchFacilities" />
            <view v-if="(locating || nearbyLoading) && !refreshingNearby" class="civic-loading" :class="{ 'civic-loading--medical': isMedical }">
              <MobileSkeleton v-for="row in 3" :key="row" class="civic-place-skeleton"
                :label="row === 1 ? '正在查询附近机构' : ''" row="text" bare />
            </view>

            <view v-if="lookupError" class="civic-contact">
              <text class="civic-source-meta" aria-live="polite">{{ lookupError }}</text>
              <MobileAction class="civic-plain-action" variant="link" @click="refresh()">重试</MobileAction>
            </view>
            <view v-if="directory && (!nearbyLoading || refreshingNearby) && (!lookupError || directory.places.length)" class="civic-places" aria-live="polite">
              <text v-if="directory.partial" class="civic-source-meta">部分结果未返回，列表可能不完整。</text>
              <MobileEmptyState v-if="!directory.places.length && !directory.partial && !directory.nextCursor && !loadingMore && !moreError && !lookupError"
                class="civic-directory-empty" :icon="activeFacilityQuery ? 'search' : 'location'"
                :title="activeFacilityQuery ? '未找到匹配机构' : '附近暂无公开联系电话的机构'"
                :description="activeFacilityQuery ? (isMedical ? '试试完整院名，或加上城市名。' : '试试完整机构名称，或换个位置。') : '可更换位置后再查。'" />
              <text v-if="directory.nameLookup" class="civic-source-meta civic-name-lookup">按院名找到 · 不限附近范围</text>
              <view v-for="place in directory.places" :key="place.id" class="civic-place">
                <view class="civic-place-head">
                  <text class="civic-place-name">{{ place.name }}</text>
                  <text class="civic-distance">{{ displayDistance(place.distanceM) }}</text>
                </view>
                <view v-if="place.tags?.length || place.emergencyType" class="civic-place-tags">
                  <text v-if="place.emergencyType && emergencyTypeLabels[place.emergencyType]" class="civic-place-tag civic-place-tag--grade">{{ emergencyTypeLabels[place.emergencyType] }}</text>
                  <text v-for="tag in place.tags" :key="tag.kind + tag.label" class="civic-place-tag"
                    :class="{ 'civic-place-tag--grade': tag.kind === 'grade', 'civic-place-tag--type': tag.kind === 'type' }">{{ tag.label }}</text>
                </view>
                <text v-if="place.address" class="civic-source-meta">{{ place.address }}</text>
                <view v-if="place.phone" class="civic-contact-evidence">
                  <MobileAction class="civic-institution-call" variant="link"
                    :aria-label="'拨打 ' + place.name + ' ' + place.phone + (place.phonePurpose ? '，' + place.phonePurpose : '')"
                    @click="callNumber(place.phone)">
                    <MobileIcon name="phone" size="16px" />
                    <text>{{ place.phone }}</text>
                  </MobileAction>
                  <text v-if="place.phonePurpose || selected.group === 'emergency'" class="civic-source-meta civic-phone-purpose">
                    {{ place.phonePurpose || '机构电话' }}
                  </text>
                  <!-- #ifdef H5 -->
                  <a v-if="place.phoneSourceUrl" class="civic-source-meta civic-contact-evidence-link" :href="place.phoneSourceUrl" target="_blank" rel="noopener noreferrer" :aria-label="place.name + '的官方电话来源' + (place.phonePublishedOn ? '，公布于 ' + place.phonePublishedOn : '')">官方来源</a>
                  <!-- #endif -->
                  <!-- #ifndef H5 -->
                  <MobileAction v-if="place.phoneSourceUrl" class="civic-contact-source-copy" variant="link"
                    :aria-label="'复制' + place.name + '的官方电话来源'" @click="copyText(place.phoneSourceUrl, '来源链接已复制')">复制来源</MobileAction>
                  <!-- #endif -->
                </view>
              </view>
              <view class="civic-more">
                <MobileLoadingStatus v-if="loadingMore" class="civic-inline-loading" :label="isMedical ? '正在加载更多医院' : '正在加载更多机构'" block />
                <text v-else-if="moreError" class="civic-source-meta" aria-live="polite">{{ moreError }}</text>
                <MobileAction v-if="!loadingMore && moreError" class="civic-plain-action" variant="link" @click="loadMore(true)">重试加载</MobileAction>
                <!-- #ifdef MP-WEIXIN -->
                <MobileAction v-if="directory.nextCursor && !loadingMore && !moreError" class="civic-plain-action" variant="link" @click="loadMore()">继续加载</MobileAction>
                <!-- #endif -->
                <!-- #ifdef H5 -->
                <view v-if="directory.nextCursor" ref="medicalTail" class="civic-medical-tail" aria-hidden="true" />
                <!-- #endif -->
                <!-- #ifdef APP && VUE3-VAPOR -->
                <view v-if="directory.nextCursor" id="civic-medical-tail" class="civic-medical-tail" aria-hidden="true" />
                <!-- #endif -->
              </view>
            </view>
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
              <MobileAction variant="link" @click="copyText(selected.sourceUrl)">复制官方来源</MobileAction>
              <!-- #endif -->
            </view>
          </template>
        </view>
      </MobileBottomSheet>
      <CivicLocationPicker v-if="editing" v-model:query="originQuery" :point="located"
        :places="suggestions"
        :search-status="searchStatus" :searching="searchStatus === '正在搜索地点…'"
        trigger-id="civic-edit-position" @search="findOrigins" @select="selectPlace" @pick="selectMapPoint" @close="cancelEdit" />
      <MobileConfirmDialog v-model="confirmClear" title="清空浏览记录？"
        message="只清空本设备上的浏览历史，不影响首页排序。" confirm-text="清空" @confirm="clearUsage" />
    </template>
  </MobileWorkspace>
</template>

<style>
.civic-frame {
  width: 100%; max-width: var(--mobile-workspace-max-width); box-sizing: border-box; align-self: center;
  padding: var(--mobile-directory-space-4) var(--mobile-workspace-inset, 16px) calc(var(--mobile-nav-height, 64px) + var(--mobile-directory-space-6));
  /* #ifndef APP */
  margin: 0 auto;
  /* #endif */
}
.civic-search-row { display: flex; flex-direction: row; align-items: center; }
.civic-search-field { flex: 1; min-width: 0; }
.civic-view-top { height: 1px; flex-shrink: 0; }
.civic-saved { display: flex; flex-direction: column; }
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
.civic-order-intro { display: flex; flex-direction: column; padding: 0 2px; }
.civic-order-caption { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.45; }
.civic-order-a11y { position: absolute; width: 1px; height: 1px; overflow: hidden; }
.civic-sort-grid { width: 100%; padding: 4px 12px 16px; box-sizing: border-box; display: flex; flex-direction: row; flex-wrap: wrap; }
.civic-sort-tile { position: relative; box-sizing: border-box; width: 25%; min-width: 0; padding: 3px; transition: transform 170ms cubic-bezier(.2,.72,.3,1); }
.civic-sort-tile--dragging, .civic-sort-grid--settling .civic-sort-tile { transition: none; }
.civic-sort-action.mobile-action { display: flex; flex-direction: column; justify-content: flex-start; align-items: center;
  width: 100%; min-height: 66px; margin: 0; padding: 5px 2px; border-radius: 10px; background-color: transparent; }
.civic-sort-tile--dragging .civic-sort-action.mobile-action, .civic-sort-tile--selected .civic-sort-action.mobile-action { background-color: var(--mobile-directory-subtle); }
.civic-sort-icon { width: 30px; height: 30px; display: flex; flex-direction: row; align-items: center; justify-content: center; margin-bottom: 4px; }
.civic-sort-label { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-label, 13px); line-height: 1.35; font-weight: 650; text-align: center; }
/* #ifdef H5 */
.civic-sort-grid { overflow-anchor: none; }
.civic-history-number { font-variant-numeric: tabular-nums; }
.civic-saved .mobile-directory-row__title { overflow-wrap: anywhere; }
.civic-sort-tile { -webkit-touch-callout: none; user-select: none; }
.civic-sort-tile--dragging .civic-sort-action.mobile-action { box-shadow: 0 6px 18px rgba(23, 50, 42, .18); cursor: grabbing; transform: scale(1.03); }
@media (min-width: 620px) and (max-height: 500px) { .civic-sort-tile { width: 16.6667%; } }
.civic-sort-label { overflow-wrap: anywhere; }
@media (max-width: 360px) {
  .civic-sort-grid { padding-inline: 8px; }
  .civic-sort-tile { padding-inline: 2px; }
  .civic-sort-action.mobile-action { padding-inline: 0; }
}
.civic-saved-order.mobile-action:focus-visible, .civic-sort-action.mobile-action:focus-visible {
  outline: 2px solid var(--mobile-workspace-focus); outline-offset: -2px;
}
@media (prefers-reduced-motion: reduce) {
  .civic-sort-tile { transition: none; }
  .civic-sort-tile--dragging .civic-sort-action.mobile-action { transform: none; }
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
.civic-category-label { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-name); font-weight: 600; line-height: 1.35; }
.civic-category-label--active { color: var(--mobile-directory-focus); font-weight: 750; }
/* #ifdef H5 */
.civic-category-tab.mobile-action { flex-basis: max(var(--mobile-directory-touch), 2.75rem); }
.civic-category-tab.mobile-action:focus-visible { outline: 2px solid var(--mobile-workspace-focus); outline-offset: -3px; }
/* #endif */
.civic-grid { display: flex; flex-direction: row; flex-wrap: wrap; align-items: stretch; margin-top: var(--mobile-directory-space-4); }
.civic-tile.mobile-action {
  display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
  width: 25%; min-width: 0; min-height: 92px; box-sizing: border-box;
  margin: 0; padding: 12px 3px 8px; white-space: normal; text-align: center;
  border: 0; border-radius: 8px;
  color: var(--mobile-workspace-ink); background-color: transparent;
}
.civic-tile-icon {
  display: flex; flex-direction: row; align-items: center; justify-content: center;
  width: 36px; height: 36px; margin-bottom: var(--mobile-directory-space-1);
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
.civic-nearby { align-items: flex-start; }
.civic-primary { margin-top: 0; }
.civic-primary .civic-contact { gap: 12px; }
.civic-official { font-weight: 700; }
.civic-position-row {
  display: flex; flex-direction: row; align-items: flex-start; gap: var(--mobile-directory-space-2); padding: 4px 0;
}
.civic-position-info { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 3px; }
.civic-position-address { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-heading, 16px); line-height: 1.45; font-weight: 700; }
.civic-position-actions { display: flex; flex-direction: row; flex-wrap: wrap; gap: 12px; }
.civic-urgent { display: flex; flex-direction: column; padding: 0 0 8px; }
.civic-urgent-call.mobile-action {
  display: flex; flex-direction: row; align-items: center; justify-content: center; gap: var(--mobile-directory-space-2);
  min-height: 48px; border-radius: 10px; margin-bottom: 2px;
  color: var(--mobile-directory-on-danger); background-color: var(--mobile-directory-danger-fill); font-weight: 750;
}
.civic-places, .civic-place { display: flex; flex-direction: column; width: 100%; }
.civic-place { padding: 10px 0 4px; margin-top: 8px; border-top: 1px solid var(--mobile-workspace-line); }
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
.civic-dial-text { margin-left: 6px; font-weight: 700; }
.civic-source { display: flex; flex-direction: column; align-items: flex-start; border-top: 1px solid var(--mobile-workspace-line); margin-top: 16px; padding-top: 10px; }
/* #ifdef H5 */
.civic-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, max(22%, 3.8rem)), 1fr)); row-gap: var(--mobile-directory-space-2); }
.civic-tile.mobile-action:focus-visible { outline: 2px solid var(--mobile-workspace-focus); outline-offset: -2px; }
@media (hover: hover) {
  .civic-tile.mobile-action:hover .civic-tile-label { color: var(--mobile-workspace-accent); }
}
.civic-tile.mobile-action { width: 100%; height: 100%; margin: 0; }
.civic-tile-label { overflow-wrap: anywhere; font-size: var(--mobile-directory-readable-label); }
.civic-tile-number { font-variant-numeric: tabular-nums; font-size: var(--mobile-directory-readable-label); }
.civic-detail-text { overflow-wrap: anywhere; }
.civic-link { display: inline-flex; align-items: center; min-height: 44px; color: var(--mobile-workspace-accent); text-underline-offset: 3px; }
.civic-link:focus-visible { outline: 2px solid var(--mobile-workspace-focus); outline-offset: 2px; }
@media (min-width: 660px) {
  .civic-search-row { --mobile-workspace-action-height: 48px; --mobile-type-input: 16px; }
  .civic-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); row-gap: 12px; }
}
/* #endif */
.civic-position { margin-top: 0; padding: 6px 0 12px; }
.civic-position-pin { color: var(--mobile-workspace-accent); margin-top: 1px; }
.civic-origin-actions { display: flex; flex-direction: row; flex-shrink: 0; gap: 2px; }
.civic-origin-action.mobile-action { min-width: 44px; padding: 0 4px; }
.civic-position-caption { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.4; }
.civic-position-actions { align-items: center; gap: 4px 12px; padding-left: 28px; }
.civic-locate.mobile-action { background: var(--mobile-directory-subtle); padding: 0 10px; border-radius: 8px; }
.civic-plain-action.mobile-action, .civic-institution-call.mobile-action {
  min-height: 44px; color: var(--mobile-workspace-accent); font-weight: 650;
}
.civic-nearby { border-top: 1px solid var(--mobile-workspace-line); padding-top: 4px; margin-top: 2px; }
.civic-medical-tail { width: 100%; height: 1px; flex-shrink: 0; }
.civic-place-head {
  display: flex; flex-direction: row; justify-content: space-between; align-items: flex-start; width: 100%; gap: var(--mobile-directory-space-2);
}
.civic-place-name { flex: 1; min-width: 0; font-size: var(--mobile-type-action, 15px); line-height: 1.4; font-weight: 700; color: var(--mobile-workspace-ink); }
.civic-distance { flex-shrink: 0; font-size: var(--mobile-type-label, 13px); line-height: 1.6; color: var(--mobile-workspace-muted); }
.civic-institution-call.mobile-action {
  align-self: flex-start; display: flex; flex-direction: row; align-items: center; gap: 6px; padding: 0 2px;
}
/* #ifdef H5 */
.civic-position-address, .civic-place-name, .civic-place .civic-source-meta { overflow-wrap: anywhere; }
.civic-distance { white-space: nowrap; font-variant-numeric: tabular-nums; }
/* #endif */

.civic-facility-search { width: 100%; margin: var(--mobile-directory-space-2) 0 var(--mobile-directory-space-1); }
.civic-inline-loading { --mobile-loading-size: 16px; --mobile-loading-gap: 8px; }
.civic-position-skeleton { --mobile-skeleton-title-width: 62%; --mobile-skeleton-short-width: 44%; }
.civic-place-skeleton {
  display: flex; flex-direction: column; width: 100%; box-sizing: border-box; min-height: 82px;
  justify-content: center; padding: var(--mobile-directory-space-3) 0;
  border-bottom: 1px solid var(--mobile-workspace-line);
  --mobile-skeleton-title-width: 70%; --mobile-skeleton-short-width: 45%;
}
.civic-contact-evidence { display: flex; flex-direction: row; align-items: center; flex-wrap: wrap; }
.civic-phone-purpose { margin-left: 6px; }
.civic-contact-source-copy.mobile-action { min-height: 44px; padding: 0 4px; color: var(--mobile-workspace-accent); font-size: var(--mobile-type-caption, 13px); }
/* #ifdef H5 */
.civic-contact-evidence-link { min-height: 44px; display: inline-flex; align-items: center; color: var(--mobile-workspace-accent); margin-left: 8px; }
/* #endif */
.civic-place-tags { display: flex; flex-direction: row; flex-wrap: wrap; gap: var(--mobile-directory-space-1); margin-top: var(--mobile-directory-space-1); }
.civic-place-tag {
  padding: 2px var(--mobile-directory-space-2);
  border-radius: 6px;
  color: var(--mobile-workspace-muted);
  background-color: var(--mobile-directory-subtle);
  font-size: var(--mobile-type-caption, 12px);
}
.civic-place-tag--type { background-color: transparent; box-shadow: inset 0 0 0 1px var(--mobile-workspace-line); }
.civic-place-tag--grade { color: var(--mobile-directory-success); font-weight: 700; }
.civic-directory-empty { width: 100%; box-sizing: border-box; }
.civic-name-lookup { width: 100%; padding: 8px 0 4px; }
.civic-more { display: flex; flex-direction: column; align-items: center; padding-top: var(--mobile-directory-space-2); }
.civic-loading { width: 100%; }
.civic-loading--medical { min-height: 246px; }
</style>
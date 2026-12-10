import { computed, ref, watch } from 'vue'
import type { LocationCoordinates } from '@mobile-core/location'
import { accurateEnough, devLookupReady, lookupEndpoint, lookupNearby, searchOrigins, type NearbyCategory, type NearbyResult, type OriginSuggestion } from '@/domain/nearby-lookup'
// #ifdef H5
import { captureBrowserGcj02 } from '@mobile-core/location'
// #endif
// #ifdef APP
import { captureNativeGcj02, nativeLocationPermission } from '@mobile-core/location'
// #endif

export function useCivicNearby(category: () => NearbyCategory | undefined) {
  const located = ref<LocationCoordinates>()
  const chosen = ref<OriginSuggestion>()
  const result = ref<NearbyResult>()
  const resultKey = ref('')
  const locating = ref(false)
  const connection = ref<'checking' | 'ready' | 'off'>(lookupEndpoint ? 'checking' : 'off')
  const loading = ref(false)
  const loadingMore = ref(false)
  const facilityQuery = ref('')
  const activeFacilityQuery = ref('')
  const keyFor = (point: LocationCoordinates, scope: NearbyCategory, term: string) =>
    JSON.stringify([point.longitude, point.latitude, scope, term])
  // Keep the origin label stable, but never show another search or location's institutions.
  const directory = computed(() => {
    const point = located.value
    const scope = category()
    return point && scope && resultKey.value === keyFor(point, scope, facilityQuery.value.trim()) ? result.value : undefined
  })
  const moreError = ref('')
  let directoryRevision = 0
  const mayLocate = ref(false)
  // #ifndef MP-WEIXIN
  mayLocate.value = true
  // #endif
  const locationError = ref('')
  const lookupError = ref('')
  const editing = ref(false)
  const query = ref('')
  const suggestions = ref<OriginSuggestion[]>([])
  const searchStatus = ref('')
  let revision = 0
  let editRevision = 0

  const originName = computed(() => chosen.value?.name || result.value?.landmark?.name || result.value?.area || result.value?.address || '')
  const originAddress = computed(() => {
    if (chosen.value?.name) return chosen.value.address === chosen.value.name ? '' : chosen.value.address
    const area = result.value?.area || result.value?.address || ''
    if (result.value?.landmark && area !== result.value.landmark.name) return area
    return ''
  })
  const positionText = computed(() => [originName.value, originAddress.value].filter(Boolean).join(' · '))
  function cancelEdit() {
    editRevision++
    editing.value = false
    query.value = ''
    suggestions.value = []
    searchStatus.value = ''
  }

  function clearLookup() {
    revision++
    located.value = undefined
    result.value = undefined
    resultKey.value = ''
    lookupError.value = ''
    moreError.value = ''
    facilityQuery.value = ''
    activeFacilityQuery.value = ''
    directoryRevision++
    loadingMore.value = false
    locationError.value = ''
    locating.value = false
    loading.value = false
    cancelEdit()
  }

  async function refresh(point = located.value, force = false) {
    const scope = category()
    if (!scope || !point || (loading.value && !force)) return
    const started = revision
    const request = ++directoryRevision
    const term = activeFacilityQuery.value
    const key = keyFor(point, scope, term)
    const hasPreviousPlaces = resultKey.value === key && Boolean(result.value?.places.length)
    const retainedMessage = '刷新失败，仍显示上次查询结果。'
    const isCurrent = () => request === directoryRevision && started === revision
    lookupError.value = ''
    moreError.value = ''
    loadingMore.value = false
    loading.value = true
    try {
      const value = await lookupNearby(point, scope, undefined, term)
      if (!isCurrent()) return
      if (value.nearbyUnavailable && !value.places.length && hasPreviousPlaces) {
        lookupError.value = retainedMessage
        return
      }
      result.value = value
      resultKey.value = key
      if (value.nearbyUnavailable) lookupError.value = '暂时取不到完整机构列表，请重试。'
    } catch (error) {
      if (isCurrent()) lookupError.value = hasPreviousPlaces ? retainedMessage : (error instanceof Error ? error.message : '位置服务暂不可用，请稍后重试。')
    } finally {
      if (isCurrent()) loading.value = false
    }
  }

  function searchFacilities(text: string) {
    const term = text.trim()
    if (!category() || term !== facilityQuery.value.trim() || term === activeFacilityQuery.value) return
    activeFacilityQuery.value = term
    if (located.value) void refresh(located.value, true)
  }

  async function loadMore(retry = false) {
    const current = directory.value
    const start = current?.nextCursor
    const point = located.value
    const scope = category()
    if (!scope || facilityQuery.value.trim() !== activeFacilityQuery.value || editing.value || !point || !current || !start || loading.value || loadingMore.value || (moreError.value && !retry)) return
    const request = directoryRevision
    loadingMore.value = true
    moreError.value = ''
    try {
      let cursor = start
      let merged = current
      const ids = new Set(current.places.map(place => place.id))
      const cursorKey = (c: typeof start) => [c.radiusM, c.afterDistanceM, c.afterPlaceId].join(':')
      const visited = new Set([cursorKey(start)])
      // A map page may contain only duplicates. Advance empty pages without losing the last successful list.
      for (let attempt = 0; attempt < 3; attempt++) {
        const update = await lookupNearby(point, scope, cursor, activeFacilityQuery.value)
        if (request !== directoryRevision || facilityQuery.value.trim() !== activeFacilityQuery.value || editing.value) return
        const fresh = update.places.filter(place => !ids.has(place.id) && !!ids.add(place.id))
        const advancesOutward = (update.nextCursor?.radiusM ?? 0) > cursor.radiusM
        if ((update.nearbyUnavailable || (update.partial && !advancesOutward && !update.searchLimited)) && !fresh.length) {
          moreError.value = '下一批暂时没能取到，请重试。'
          return
        }
        const next = update.nextCursor
        const stuck = next && visited.has(cursorKey(next))
        merged = {
          ...merged, ...update, address: update.address || merged.address,
          area: update.area || merged.area, landmark: update.landmark || merged.landmark,
          nearestWithoutPhoneM: update.nearestWithoutPhoneM === undefined ? merged.nearestWithoutPhoneM
            : Math.min(merged.nearestWithoutPhoneM ?? update.nearestWithoutPhoneM, update.nearestWithoutPhoneM),
          nextCursor: stuck ? undefined : next, searchLimited: merged.searchLimited || update.searchLimited || Boolean(stuck),
          places: [...merged.places, ...fresh].sort((a, b) => a.distanceM - b.distanceM || a.id.localeCompare(b.id))
        }
        result.value = merged
        if (fresh.length || !next || stuck) return
        visited.add(cursorKey(next))
        cursor = next
      }
    } catch (error) {
      if (request === directoryRevision) moreError.value = error instanceof Error ? error.message : '没能加载更多机构，请重试。'
    } finally {
      if (request === directoryRevision) loadingMore.value = false
    }
  }

  async function locate() {
    // #ifndef MP-WEIXIN
    if (!category() || locating.value || !lookupEndpoint) return
    clearLookup()
    chosen.value = undefined
    const request = revision
    locating.value = true
    try {
      let point: LocationCoordinates
      // #ifdef H5
      point = await captureBrowserGcj02()
      // #endif
      // #ifdef APP
      point = await captureNativeGcj02({ requirePrecise: true })
      // #endif
      if (request !== revision) return
      if (!accurateEnough(point)) {
        locationError.value = '位置精度不足，请手动选地点。'
        return
      }
      located.value = point
      void refresh(point)
    } catch (error) {
      if (request === revision) locationError.value = error instanceof Error ? error.message : '无法定位，请手动选地点。'
    } finally {
      if (request === revision) locating.value = false
    }
    // #endif
  }

  async function onEnter() {
    if (!category() || !lookupEndpoint) return
    const request = revision
    const ready = await devLookupReady()
    if (request !== revision) return
    connection.value = ready ? 'ready' : 'off'
    if (!ready) return
    if (chosen.value) {
      located.value = chosen.value
      void refresh(chosen.value)
      return
    }

    // #ifdef H5
    try {
      const permission = await navigator.permissions?.query({ name: 'geolocation' })
      if (request !== revision || editing.value) return
      if (permission?.state === 'granted') {
        void locate()
      } else if (permission?.state === 'denied') {
        locationError.value = '定位权限未开启，可以手动选地点。'
      }
    } catch { /* Explicit action remains available. */ }
    // #endif
    // #ifdef APP
    if (nativeLocationPermission() === 'granted' && !editing.value) void locate()
    // #endif
  }
  function startEdit() {
    if (!lookupEndpoint) return
    editing.value = true
    searchStatus.value = ''
  }

  watch(query, () => {
    editRevision++
    suggestions.value = []
    searchStatus.value = ''
  }, { flush: 'sync' })

  async function findOrigins(text: string) {
    if (!editing.value || text !== query.value.trim() || text.length < 2) return
    const request = ++editRevision
    searchStatus.value = '正在搜索地点…'
    try {
      const matches = await searchOrigins(text, located.value)
      if (request !== editRevision) return
      suggestions.value = matches
      searchStatus.value = matches.length ? '' : '没找到这个地点，试试加上城市或区名。'
    } catch (error) {
      if (request === editRevision) searchStatus.value = error instanceof Error ? error.message : '地点搜索暂不可用。'
    }
  }

  function selectMapPoint(point: LocationCoordinates) {
    if (!Number.isFinite(point.longitude) || !Number.isFinite(point.latitude) ||
        Math.abs(point.longitude) > 180 || Math.abs(point.latitude) > 90) return
    selectPlace({ ...point, id: '', name: '', address: '' })
  }

  function selectPlace(place: OriginSuggestion) {
    clearLookup()
    chosen.value = place
    located.value = place
    void refresh(place)
  }

  function selectOrigin(id: string) {
    const place = suggestions.value.find(item => item.id === id)
    if (place) selectPlace(place)
  }

  return {
    chosen, located, directory, locating, loading, connection, mayLocate, locationError,
    lookupError: computed(() => facilityQuery.value.trim() === activeFacilityQuery.value ? lookupError.value : ''), editing, query, searchStatus,
    originName, originAddress, positionText, suggestions, clearLookup, refresh, locate, onEnter, facilityQuery, activeFacilityQuery, searchFacilities, loadMore, loadingMore, moreError, selectMapPoint,
    startEdit, cancelEdit, findOrigins, selectPlace
  }
}

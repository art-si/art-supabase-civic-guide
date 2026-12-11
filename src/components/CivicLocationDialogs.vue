<script setup lang="ts">
import { ref } from 'vue'
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileBottomSheet from '@mobile-core/components/MobileBottomSheet.vue'
import MobileConfirmDialog from '@mobile-core/components/MobileConfirmDialog.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
const location = defineModel<boolean>('location', { required: true })
const privacy = defineModel<boolean>('privacy', { required: true })
const settings = defineModel<boolean>('settings', { required: true })
type LocationAction = 'consent' | 'locate' | 'edit'
defineProps<{ allowed: boolean; action: LocationAction; locationError: string; mayLocate: boolean }>()
const emit = defineEmits<{
  skip: []; use: [action: LocationAction]; 'after-close': []; withdraw: []; 'choose-location': [action: 'locate' | 'edit']
}>()
const confirmWithdraw = ref(false)
let nextAction: 'locate' | 'edit' | undefined
function chooseLocation(action: 'locate' | 'edit') {
  nextAction = action
  settings.value = false
}
function finishSettings() {
  const action = nextAction
  nextAction = undefined
  if (action && !settings.value) emit('choose-location', action)
}
</script>

<template>
  <MobileConfirmDialog v-model="location" :title="allowed ? '设置查询位置' : '开启附近服务？'" :destructive="false"
    :message="allowed ? (locationError || '设置查询位置后，可查看附近机构。') : '开启后可查看附近医院、派出所等机构。所选地点或当前位置会经境外服务处理，并将必要信息发给高德。跳过不影响搜索和拨打热线。'"
    :cancel-text="allowed ? '取消' : '暂不使用'"
    :confirm-text="action === 'consent' ? '同意' : action === 'locate' ? (allowed ? '使用当前位置' : '同意并定位') : '选地点'"
    @cancel="emit('skip')" @confirm="emit('use', action)" @after-close="emit('after-close')" />
  <MobileBottomSheet v-model="settings" title="位置设置" close-label="关闭位置设置" trigger-id="civic-saved-location" @after-leave="finishSettings">
    <view class="civic-location-settings">
      <MobileAction v-if="mayLocate" class="mobile-directory-row" wrap @click="chooseLocation('locate')">
        <view class="mobile-directory-row__icon"><MobileIcon name="location" size="20px" /></view>
        <text class="mobile-directory-row__title">使用当前位置</text>
        <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
      </MobileAction>
      <MobileAction class="mobile-directory-row" wrap @click="chooseLocation('edit')">
        <view class="mobile-directory-row__icon"><MobileIcon name="search" size="20px" /></view>
        <text class="mobile-directory-row__title">手动选地点</text>
        <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
      </MobileAction>
    </view>
  </MobileBottomSheet>
  <MobileBottomSheet v-model="privacy" title="位置隐私" close-label="关闭位置隐私" trigger-id="civic-location-privacy">
    <view class="civic-location-privacy-copy">
      <text class="civic-source-meta">为查找附近机构，会处理你选择的地点或设备授予的精确位置，以及搜索词、服务类别和网络连接信息。查询数据由 Supabase 处理，主数据库位于印度孟买，网络入口或边缘服务可能位于其他境外地区；必要信息会发送给高德开放平台。应用不会在本机保存坐标。</text>
      <text class="civic-source-meta">查询或行使个人信息权利可联系开发者 869123771@qq.com 或服务商隐私团队 privacy@supabase.com。也可在系统设置中关闭定位权限。</text>
      <MobileAction v-if="allowed" class="civic-withdraw-action" variant="link" @click="confirmWithdraw = true">关闭附近查询</MobileAction>
    </view>
  </MobileBottomSheet>
  <MobileConfirmDialog v-model="confirmWithdraw" title="关闭附近查询？"
    message="将撤回位置授权并清除本次使用的位置，不影响搜索和拨打热线。"
    cancel-text="取消" confirm-text="确认关闭" @confirm="emit('withdraw')" />
</template>

<style scoped lang="scss">
.civic-location-privacy-copy { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 8px var(--mobile-directory-space-4) var(--mobile-directory-space-3); }
.civic-location-settings { padding: 0 var(--mobile-directory-space-4) var(--mobile-directory-space-3); }
.civic-source-meta { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.55; }
.civic-withdraw-action.mobile-action { min-height: 44px; color: var(--mobile-directory-danger); font-weight: 650; }
</style>

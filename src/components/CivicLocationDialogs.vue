<script setup lang="ts">
import { ref } from 'vue'
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileBottomSheet from '@mobile-core/components/MobileBottomSheet.vue'
import MobileConfirmDialog from '@mobile-core/components/MobileConfirmDialog.vue'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
const location = defineModel<boolean>('location', { required: true })
const privacy = defineModel<boolean>('privacy', { required: true })
type LocationAction = 'consent' | 'locate' | 'edit' | 'done'
defineProps<{ allowed: boolean; action: LocationAction; locationError: string; fromSettings: boolean }>()
const emit = defineEmits<{
  skip: []; use: [action: LocationAction]; 'after-close': []; withdraw: []
}>()
const confirmWithdraw = ref(false)
const consentCopy = '开启后可查看附近医院、派出所等机构。所选地点或当前位置会经境外服务处理，并将必要信息发给高德。跳过不影响搜索和拨打热线。'
</script>

<template>
  <MobileConfirmDialog v-model="location" :title="fromSettings && allowed ? '位置设置' : allowed ? '设置查询位置' : '开启附近服务？'" :destructive="false"
    :message="!allowed || fromSettings ? consentCopy : (locationError || '设置查询位置后，可查看附近机构。')"
    :cancel-text="allowed ? '取消' : '暂不使用'"
    :confirm-text="action === 'done' ? '完成' : action === 'consent' ? '同意' : action === 'locate' ? (allowed ? '使用当前位置' : '同意并定位') : '选地点'"
    @cancel="emit('skip')" @confirm="emit('use', action)" @after-close="emit('after-close')">
    <!-- #ifdef MP-WEIXIN -->
    <MobileAction v-if="allowed && !fromSettings && action === 'locate'" class="civic-withdraw-manual"
      variant="link" @click="emit('use', 'edit')">手动选地点</MobileAction>
    <!-- #endif -->
  </MobileConfirmDialog>
  <MobileBottomSheet v-model="privacy" title="位置隐私" close-label="关闭位置隐私" trigger-id="civic-location-privacy">
    <view class="civic-location-privacy-copy">
      <text class="civic-source-meta">为查找附近机构，会处理你选择的地点或设备授予的精确位置，以及搜索词、服务类别和网络连接信息。查询数据由 Supabase 处理，主数据库位于印度孟买，网络入口或边缘服务可能位于其他境外地区；必要信息会发送给高德开放平台。应用不会在本机保存坐标。</text>
      <text class="civic-source-meta">查询或行使个人信息权利可联系开发者 869123771@qq.com 或服务商隐私团队 privacy@supabase.com。也可在系统设置中关闭定位权限。</text>
      <MobileAction v-if="allowed" class="civic-withdraw-action" variant="link" tone="danger" @click="confirmWithdraw = true">关闭附近查询</MobileAction>
    </view>
  </MobileBottomSheet>
  <MobileConfirmDialog v-model="confirmWithdraw" title="关闭附近查询？"
    message="将撤回位置授权并清除本次使用的位置，不影响搜索和拨打热线。"
    cancel-text="取消" confirm-text="确认关闭" @confirm="emit('withdraw')" />
</template>

<style scoped lang="scss">
.civic-location-privacy-copy { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 8px var(--mobile-directory-space-4) var(--mobile-directory-space-3); }
.civic-source-meta { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.55; }
</style>

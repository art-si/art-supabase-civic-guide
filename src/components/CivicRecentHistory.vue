<script setup lang="ts">
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileEmptyState from '@mobile-core/components/MobileEmptyState.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import type { MobileIconName } from '@mobile-core/icons'
import type { Channel } from '@/domain/channels'

defineOptions({ options: { styleIsolation: 'apply-shared' } })
defineProps<{ recent: readonly Channel[]; iconFor: (channel: Channel) => MobileIconName; groupColors: Record<Channel['group'], string> }>()
const emit = defineEmits<{ clear: []; open: [channel: Channel] }>()
</script>

<template>
  <view v-if="recent.length" class="mobile-directory-history civic-recent-list">
    <MobileAction v-for="item in recent" :key="item.id" class="mobile-directory-row" wrap
      :aria-label="'再次查看' + item.name" @click="emit('open', item)">
      <view class="mobile-directory-row__icon" :class="'civic-tile-icon--' + item.group">
        <MobileIcon :name="iconFor(item)" size="19px" :color="groupColors[item.group]" />
      </view>
      <text class="mobile-directory-row__title">{{ item.name }}</text>
      <text class="mobile-directory-row__meta">{{ item.phone || '官网' }}</text>
      <MobileIcon class="mobile-directory-row__end" name="chevron" size="15px" tone="muted" />
    </MobileAction>
    <MobileAction class="civic-history-clear" variant="link" @click="emit('clear')">清空记录</MobileAction>
  </view>
  <MobileEmptyState v-else icon="time" title="暂无浏览记录" />
</template>

<style scoped lang="scss">
.civic-recent-list.mobile-directory-history { padding: 0 var(--mobile-directory-space-4); }
.civic-history-clear.mobile-action { min-height: 44px; padding: 0 4px; color: var(--mobile-directory-danger); font-size: var(--mobile-type-caption, 13px); }
.civic-tile-icon--emergency { color: var(--mobile-directory-danger); }
.civic-tile-icon--service { color: var(--mobile-directory-success); }
.civic-tile-icon--complaint { color: var(--mobile-directory-info); }
.civic-tile-icon--report { color: var(--mobile-directory-notice); }
.civic-tile-icon--petition { color: var(--mobile-directory-info); }
</style>

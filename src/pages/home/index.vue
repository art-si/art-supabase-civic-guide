<script setup lang="ts">
import { computed, ref } from 'vue'
import MobileAction from '@mobile-core/components/MobileAction.vue'
import MobileEmptyState from '@mobile-core/components/MobileEmptyState.vue'
import MobileIcon from '@mobile-core/components/MobileIcon.vue'
import MobileSearch from '@mobile-core/components/MobileSearch.vue'
import MobileSectionHeading from '@mobile-core/components/MobileSectionHeading.vue'
import MobileSegmented from '@mobile-core/components/MobileSegmented.vue'
import MobileTopBar from '@mobile-core/components/MobileTopBar.vue'
import MobileWorkspace from '@mobile-core/components/MobileWorkspace.vue'
import { channels, type Channel } from '@/domain/channels'

type Category = 'all' | Exclude<Channel['group'], 'emergency'>
const categories: readonly { value: Category; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'service', label: '咨询办理' },
  { value: 'complaint', label: '投诉举报' },
  { value: 'petition', label: '信访' }
]
const groupTitle: Record<Channel['group'], string> = {
  emergency: '紧急求助', service: '咨询办理', complaint: '投诉举报', petition: '信访'
}
const query = ref('')
const category = ref<Category>('all')
const searchReset = ref(0)
const emergency = channels.filter(item => item.group === 'emergency' && item.phone)
const emergencySource = emergency[0]
const nonEmergency = channels.filter(item => item.group !== 'emergency')
const results = computed(() => {
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return nonEmergency.filter(item => {
    if (category.value !== 'all' && item.group !== category.value) return false
    const haystack = [item.name, groupTitle[item.group], item.phone, item.summary, item.scope, ...item.keywords].join(' ').toLowerCase()
    return terms.every(term => haystack.includes(term))
  })
})

function reset() {
  query.value = ''
  category.value = 'all'
  // Uni H5 may keep the native input value after a programmatic clear.
  searchReset.value++
}

function call(item: Channel) {
  if (!item.phone) return
  // #ifdef H5
  window.location.href = 'tel:' + item.phone
  // #endif
  // #ifndef H5
  uni.makePhoneCall({ phoneNumber: item.phone })
  // #endif
}

// #ifndef H5
function copyUrl(url?: string) {
  if (!url) return
  uni.setClipboardData({
    data: url,
    success: () => uni.showToast({ title: '链接已复制', icon: 'none' }),
    fail: () => uni.showToast({ title: '未能复制，请重试', icon: 'none' })
  })
}
// #endif
</script>

<template>
  <MobileWorkspace container-class="mobile-page civic-page">
    <view class="civic-frame">
      <MobileTopBar title="民生路标" eyebrow="公共服务指引" subtitle="中国大陆求助与办事" />
      <view class="civic-layout">
        <view class="civic-emergency" role="region" aria-label="紧急求助">
          <view class="civic-urgent-heading">
            <view class="civic-urgent-icon" aria-hidden="true"><MobileIcon name="warning" size="20px" /></view>
            <text class="civic-urgent-title" role="heading" aria-level="2">紧急求助</text>
          </view>
          <text class="civic-urgent-summary">遇到紧急情况，请直接拨打对应电话。</text>
          <view class="civic-emergency-grid">
            <MobileAction
              v-for="item in emergency" :key="item.id" class="civic-emergency-call" wrap
              :aria-label="'拨打' + item.name + ' ' + item.phone" @click="call(item)"
            >
              <text class="civic-emergency-number">{{ item.phone }}</text>
              <text class="civic-emergency-name">{{ item.name }}</text>
            </MobileAction>
          </view>
          <view v-if="emergencySource" class="civic-emergency-source">
            <!-- #ifdef H5 -->
            <a class="civic-link civic-source-link" :href="emergencySource.sourceUrl" target="_blank" rel="noopener noreferrer">
              应急号码官方来源 <span aria-hidden="true">↗</span>
            </a>
            <!-- #endif -->
            <!-- #ifndef H5 -->
            <MobileAction class="civic-source-link" variant="link" wrap
              @click="copyUrl(emergencySource.sourceUrl)">复制应急号码官方来源</MobileAction>
            <!-- #endif -->
            <text class="civic-source-meta">{{ emergencySource.scope }}。</text>
            <text class="civic-source-meta">{{ emergencySource.sourceName }} · 核验 {{ emergencySource.verifiedOn }}</text>
          </view>
        </view>

        <view class="civic-directory" role="region" aria-label="非紧急服务">
          <MobileSectionHeading title="非紧急服务" />
          <MobileSearch
            v-model="query" :key="searchReset" class="civic-filters" name="channel-search" label="搜索非紧急服务"
            placeholder="搜问题、号码" action-label="" live
          />
          <MobileSegmented v-model="category" class="civic-category" label="渠道类别" :options="categories" />
          <view v-if="category === 'all' || category === 'complaint'" class="civic-guidance">
            <text class="civic-guidance-title">投诉和举报有什么不同？</text>
            <text class="civic-muted">投诉是请求处理自身遇到的纠纷；举报是反映涉嫌违法违规的线索。</text>
          </view>
          <text v-if="category === 'petition'" class="civic-guidance civic-muted">信访用于反映意见、建议或诉求；有紧急危险请先拨打上方电话。</text>

          <view v-if="results.length" class="civic-list">
            <view v-for="item in results" :key="item.id" class="civic-channel">
              <text class="civic-kicker">{{ groupTitle[item.group] }}</text>
              <text class="civic-channel-title" role="heading" aria-level="3">{{ item.name }}</text>
              <text class="civic-summary">{{ item.summary }}</text>
              <text class="civic-muted">适用范围：{{ item.scope }}</text>
              <view class="civic-channel-actions">
                <MobileAction
                  v-if="item.phone" class="civic-dial" wrap
                  :aria-label="'拨打' + item.name + ' ' + item.phone" @click="call(item)"
                >
                  <MobileIcon name="phone" size="17px" tone="accent" aria-hidden="true" />
                  <text class="civic-dial-number">{{ item.phone }}</text>
                </MobileAction>
                <!-- #ifdef H5 -->
                <a v-if="item.url" class="civic-link civic-entry-link" :href="item.url" target="_blank" rel="noopener noreferrer"
                  :aria-label="'打开官方入口：' + item.name">打开官方入口 <span aria-hidden="true">↗</span></a>
                <!-- #endif -->
                <!-- #ifndef H5 -->
                <MobileAction v-if="item.url" class="civic-entry-link" variant="link" wrap
                  :aria-label="'复制官方入口：' + item.name" @click="copyUrl(item.url)">复制官方入口</MobileAction>
                <!-- #endif -->
              </view>
              <view class="civic-source">
                <!-- #ifdef H5 -->
                <a class="civic-link civic-source-link" :href="item.sourceUrl" target="_blank" rel="noopener noreferrer"
                  :aria-label="'查看官方来源：' + item.name">查看官方来源 <span aria-hidden="true">↗</span></a>
                <!-- #endif -->
                <!-- #ifndef H5 -->
                <MobileAction class="civic-source-link" variant="link" wrap
                  :aria-label="'复制官方来源：' + item.name" @click="copyUrl(item.sourceUrl)">复制官方来源</MobileAction>
                <!-- #endif -->
                <text class="civic-source-meta">{{ item.sourceName }} · 核验 {{ item.verifiedOn }}</text>
              </view>
            </view>
          </view>
          <MobileEmptyState
            v-else class="civic-empty" icon="search" title="没找到匹配的渠道"
            description="试试更简短的关键词，或查看全部渠道。紧急电话始终在上方。"
            show-actions
          >
            <MobileAction variant="link" @click="reset">查看全部渠道</MobileAction>
          </MobileEmptyState>
          <text class="civic-footer">本站仅提供公共服务指引，不是受理机构，不代拨电话、不接收材料。</text>
        </view>
      </view>
    </view>
  </MobileWorkspace>
</template>

<style>
.civic-page {
  --civic-urgent-surface: #fff4f1;
  --civic-urgent-card: #fffaf8;
  --civic-urgent-line: #edd0c8;
  --civic-urgent-ink: #972d26;
  --civic-subtle: #eef2f8;
  --mobile-header-decoration: none;
}
.civic-frame {
  width: 100%;
  max-width: 1080px;
  align-self: center;
  /* #ifndef APP */
  margin: 0 auto;
  /* #endif */
}
.civic-layout {
  padding: 16px var(--mobile-workspace-inset, 16px) 28px;
  /* #ifndef APP */
  padding-bottom: max(28px, var(--mobile-safe-bottom, 0px));
  /* #endif */
}
.civic-emergency {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 14px;
  border: 1px solid var(--civic-urgent-line);
  border-radius: var(--mobile-workspace-card-radius, 20px);
  background-color: var(--civic-urgent-surface);
}
.civic-urgent-heading { display: flex; align-items: center; flex-direction: row; }
.civic-urgent-icon { display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; margin-right: 6px; color: var(--civic-urgent-ink); }
.civic-urgent-title { font-size: var(--mobile-type-title, 20px); line-height: 1.35; font-weight: 700; color: var(--civic-urgent-ink); }
.civic-urgent-summary { margin-top: 4px; color: var(--mobile-workspace-ink); font-size: var(--mobile-type-label, 14px); line-height: 1.5; }
.civic-emergency-grid {
  display: flex; flex-direction: row; flex-wrap: wrap; justify-content: space-between; margin-top: 12px;
}
.civic-emergency-call.mobile-action {
  display: flex; flex-direction: column; align-items: flex-start; justify-content: center;
  box-sizing: border-box; width: 48.5%; min-height: 76px; margin: 0 0 8px; padding: 8px 12px;
  text-align: left; white-space: normal; border: 1px solid var(--civic-urgent-line); border-radius: 12px;
  color: var(--civic-urgent-ink); background-color: var(--civic-urgent-card);
}
.civic-emergency-number { color: var(--civic-urgent-ink); font-size: var(--mobile-type-heading, 26px); font-weight: 750; line-height: 1.13; }
.civic-emergency-name { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-label, 14px); line-height: 1.4; margin-top: 4px; }
.civic-emergency-source {
  display: flex; flex-direction: column; align-items: flex-start;
  margin-top: 4px; border-top: 1px solid var(--civic-urgent-line);
}
.civic-directory { min-width: 0; margin-top: 26px; }
.civic-filters { margin-top: 12px; }
.civic-category { margin-top: 10px; }
.civic-guidance {
  display: flex; flex-direction: column; margin-top: 12px; padding: 10px 12px;
  border-radius: 12px; background-color: var(--civic-subtle);
}
.civic-guidance-title { color: var(--mobile-workspace-ink); font-size: var(--mobile-type-label, 14px); line-height: 1.5; font-weight: 700; }
.civic-channel {
  display: flex; flex-direction: column; min-width: 0; margin-top: 12px;
  padding: var(--mobile-workspace-card-padding, 16px);
  border: 1px solid var(--mobile-workspace-line); border-radius: var(--mobile-workspace-card-radius, 20px);
  background-color: var(--mobile-workspace-surface);
}
.civic-kicker { color: var(--mobile-workspace-accent); font-size: var(--mobile-type-label, 14px); line-height: 1.4; font-weight: 700; }
.civic-channel-title { margin-top: 3px; color: var(--mobile-workspace-ink); font-size: var(--mobile-type-title, 20px); line-height: 1.35; font-weight: 700; }
.civic-summary { margin-top: 7px; color: var(--mobile-workspace-ink); font-size: var(--mobile-type-body, 16px); line-height: 1.55; }
.civic-muted { margin-top: 4px; color: var(--mobile-workspace-muted); font-size: var(--mobile-type-label, 14px); line-height: 1.55; }
.civic-channel-actions { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; margin-top: 8px; }
.civic-dial.mobile-action {
  display: flex; flex-direction: row; justify-content: center; align-items: center; flex-wrap: wrap;
  min-height: 48px; margin: 0 12px 0 0; padding: 6px 12px; border-radius: 10px;
  background-color: var(--civic-subtle); color: var(--mobile-workspace-accent);
}
.civic-dial-number { margin-left: 7px; font-size: var(--mobile-type-action, 16px); font-weight: 700; }
.civic-source { display: flex; flex-direction: column; align-items: flex-start; margin-top: 8px; border-top: 1px solid var(--mobile-workspace-line); }
.civic-source-link { min-height: 44px; }
.civic-source-meta, .civic-footer { color: var(--mobile-workspace-muted); font-size: var(--mobile-type-caption, 13px); line-height: 1.55; }
.civic-empty { margin-top: 16px; }
.civic-footer { display: block; margin-top: 20px; }

/* #ifdef H5 */
.mobile-page.civic-page { --mobile-workspace-max-width: 1080px; color-scheme: light dark; }
.civic-emergency-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
}
.civic-emergency-call.mobile-action { width: 100%; margin: 0; }
.civic-urgent-title, .civic-channel-title { font-size: max(20px, 1.25rem); }
.civic-emergency-number { font-size: max(25px, 1.65rem); font-variant-numeric: tabular-nums; }
.civic-emergency-name, .civic-guidance-title, .civic-muted, .civic-urgent-summary { font-size: max(14px, .875rem); }
.civic-summary { font-size: max(16px, 1rem); }
.civic-kicker, .civic-source-meta, .civic-footer { font-size: max(12px, .8rem); }
.civic-channel { overflow-wrap: anywhere; }
.civic-link {
  display: inline-flex; align-items: center; gap: 5px; min-height: 44px; max-width: 100%;
  color: var(--mobile-workspace-accent); font-size: max(14px, .875rem); text-underline-offset: 3px;
}
.civic-link:focus-visible { outline: 2px solid var(--mobile-workspace-focus); outline-offset: 3px; border-radius: 4px; }
.civic-entry-link { font-weight: 650; }
@media (min-width: 768px) {
  .civic-layout {
    display: grid; grid-template-columns: minmax(275px, .92fr) minmax(350px, 1.3fr);
    align-items: start; gap: 24px;
  }
  .civic-emergency { position: sticky; top: 16px; }
  .civic-directory { margin-top: 0; }
}
@media (prefers-color-scheme: dark) {
  .civic-page {
    --mobile-workspace-canvas: #101721;
    --mobile-workspace-surface: #182331;
    --mobile-workspace-ink: #eff4fa;
    --mobile-workspace-muted: #bccadc;
    --mobile-workspace-line: #3c4d60;
    --mobile-workspace-focus: #96bcff;
    --mobile-workspace-accent: #a4c7ff;
    --mobile-segmented-background: #233246;
    --tms-surface: #182331;
    --tms-text: #eff4fa;
    --tms-text-strong: #eff4fa;
    --tms-muted: #bccadc;
    --tms-line: #3c4d60;
    --tms-line-subtle: #3c4d60;
    --tms-primary: #a4c7ff;
    --civic-subtle: #233246;
    --civic-urgent-surface: #302021;
    --civic-urgent-card: #3b2727;
    --civic-urgent-line: #71504d;
    --civic-urgent-ink: #ffb6a9;
  }
}
/* #endif */
</style>

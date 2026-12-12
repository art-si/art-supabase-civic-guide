<script setup lang="ts">
defineOptions({ name: 'CivicGuide' })

// #ifdef APP && VUE3-VAPOR
import { useNativeIconFont } from '@mobile-core/native-icon-font'
useNativeIconFont()
// #endif
</script>

<style lang="scss">
@use '@mobile-core/styles/global.scss' as platform;
@use '@mobile-core/styles/workspace.scss' as workspace;
@use '@mobile-core/styles/typography.scss' as typography;
@use '@mobile-core/styles/directory.scss' as directory;

/* #ifdef MP-WEIXIN */
@include platform.apply('tms', $embed-body-font: false);
/* #endif */
/* #ifndef MP-WEIXIN */
@include platform.apply('tms');
/* #endif */
@include typography.apply();
@include workspace.apply();
@include directory.apply();

// The shared workspace mounts only after the Harmony privacy gate.
.mobile-directory {
  --mobile-directory-segment-track: var(--mobile-directory-surface);
  --mobile-directory-active-fill: var(--mobile-directory-subtle);
  --mobile-control-radius: var(--mobile-directory-radius-control);
  --mobile-touch-min: var(--mobile-directory-touch);
}
.mobile-directory.mobile-appearance-light {
  @include directory.colors(directory.$light);
  /* #ifdef H5 */
  color-scheme: light;
  /* #endif */
}
.mobile-directory.mobile-appearance-dark {
  @include directory.colors(directory.$dark);
  /* #ifdef H5 */
  color-scheme: dark;
  /* #endif */
}
</style>

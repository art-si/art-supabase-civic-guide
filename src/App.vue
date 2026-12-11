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
</style>

<script setup lang="ts">
/**
 * The drifting circles behind a dark hero band (`bg-hero`), as approved in
 * `design-proposals/dukavo-landing-mobile.html` and shipped in Flutter's
 * `HeroBand`. Flat shapes only: a thin lime ring, a faint disc and a lime dot.
 * No gradients, glows or blur. Purely decorative, so it is hidden from
 * assistive technology, and it stands still under reduced motion.
 *
 * The parent must be `relative overflow-hidden`; its content should sit above
 * this layer (`relative z-10`).
 */
withDefaults(defineProps<{ size?: 'md' | 'lg' }>(), { size: 'md' })
</script>

<template>
  <div class="hero-orbs" :class="`hero-orbs--${size}`" aria-hidden="true">
    <i class="hero-orbs__ring" />
    <i class="hero-orbs__disc" />
    <i class="hero-orbs__dot" />
  </div>
</template>

<style scoped>
.hero-orbs {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.hero-orbs i {
  position: absolute;
  display: block;
  border-radius: 9999px;
}

.hero-orbs__ring {
  inline-size: var(--ring);
  block-size: var(--ring);
  inset-inline-end: calc(var(--ring) * -0.4);
  inset-block-start: calc(var(--ring) * -0.4);
  border: 1.5px solid color-mix(in srgb, var(--color-accent-400) 22%, transparent);
  animation: hero-orbs-drift-a 26s ease-in-out infinite alternate;
}

.hero-orbs__disc {
  inline-size: var(--disc);
  block-size: var(--disc);
  inset-inline-start: 30%;
  inset-block-end: calc(var(--disc) * -0.55);
  background: color-mix(in srgb, var(--text-on-hero) 4.5%, transparent);
  animation: hero-orbs-drift-b 32s ease-in-out infinite alternate;
}

.hero-orbs__dot {
  inline-size: 12px;
  block-size: 12px;
  inset-inline-end: 20%;
  inset-block-start: 26px;
  background: color-mix(in srgb, var(--color-accent-400) 45%, transparent);
  animation: hero-orbs-drift-b 18s ease-in-out infinite alternate;
}

.hero-orbs--md {
  --ring: 200px;
  --disc: 130px;
}

.hero-orbs--lg {
  --ring: 420px;
  --disc: 280px;
}

@keyframes hero-orbs-drift-a {
  to {
    transform: translate(-22px, 20px);
  }
}

@keyframes hero-orbs-drift-b {
  to {
    transform: translate(24px, -14px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-orbs i {
    animation: none;
  }
}
</style>

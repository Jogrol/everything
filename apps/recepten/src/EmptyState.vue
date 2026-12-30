<template>
  <div class="empty">
    <h2>Nog geen recepten</h2>
    <p>Geef Claude een link naar een recept en vraag om het in Thuis te bewaren. Dan verschijnt het hier.</p>
  </div>
</template>

<style scoped>
.empty {
  position: absolute;
  inset: calc(14px + var(--safe-top)) 14px var(--bar);
  padding: 64px 24px;
  border-radius: 34px;
  background: var(--recepten);
  color: #fff;
  font-size: 18px;
}
h2 {
  font-size: 44px;
}
</style>

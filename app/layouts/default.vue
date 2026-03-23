<script setup lang="ts">
const route = useRoute()
const sidebarOpen = ref(true)

onMounted(() => {
  if (window.innerWidth < 1024) sidebarOpen.value = false
})

watch(() => route.path, () => {
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    sidebarOpen.value = false
  }
})

const navSections = [
  {
    title: 'Visão Geral',
    links: [
      {
        to: '/',
        label: 'Dashboard',
        icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
      },
      {
        to: '/planning',
        label: 'Planejamento',
        icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
      },
      {
        to: '/budget',
        label: 'Orcamento',
        icon: 'M17 9V7a5 5 0 00-10 0v2M5 9h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2v-8a2 2 0 012-2zm4 4h6',
      },
      {
        to: '/calendar',
        label: 'Calendario',
        icon: 'M8 7V3m8 4V3m-9 4h10m-11 9h12a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2zm4-7h4',
      },
      {
        to: '/analytics',
        label: 'Analises',
        icon: 'M11 3v18m0 0l-4-4m4 4l4-4M5 12h14',
      },
      {
        to: '/debts',
        label: 'Dividas',
        icon: 'M17 9V7a5 5 0 00-10 0v2M5 9h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2v-8a2 2 0 012-2zm10 4h.01',
      },
      {
        to: '/achievements',
        label: 'Conquistas',
        icon: 'M5 3h14a2 2 0 012 2v3a2 2 0 01-.586 1.414l-2.828 2.828a2 2 0 00-.586 1.414V19a2 2 0 01-2 2H9a2 2 0 01-2-2v-5.344a2 2 0 00-.586-1.414L3.586 9.414A2 2 0 013 8V5a2 2 0 012-2z',
      },
    ],
  },
  {
    title: 'Gestão',
    links: [
      {
        to: '/settings',
        label: 'Fixos',
        icon: 'M3 7h18M6 12h12M9 17h6',
      },
      {
        to: '/income',
        label: 'Entradas',
        icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
      },
      {
        to: '/wishlist',
        label: 'Wishlist',
        icon: 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z',
      },
      {
        to: '/goals',
        label: 'Metas',
        icon: 'M13 10V3L4 14h7v7l9-11h-7z',
      },
      {
        to: '/themes',
        label: 'Temas',
        icon: 'M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01',
      },
    ],
  },
]

function isActive(to: string) {
  if (to === '/') return route.path === '/'
  return route.path.startsWith(to)
}
</script>

<template>
  <div class="layout" :class="{ 'has-sidebar': sidebarOpen }">

    <!-- ── Sidebar ──────────────────────────────────────────────────────────── -->
    <aside
      class="sidebar"
      :class="{ open: sidebarOpen }"
      style="background-color: var(--color-surface); border-right: 1px solid var(--color-border);"
    >
      <!-- Brand -->
      <div class="brand" style="border-bottom: 1px solid var(--color-border);">
        <div class="brand-icon" style="background-color: var(--color-accent); color: #fff;">₢</div>
        <span class="brand-name" style="color: var(--color-text);">Financeiro</span>
      </div>

      <!-- Nav -->
      <nav class="sidebar-nav">
        <div v-for="section in navSections" :key="section.title" class="nav-section">
          <p class="nav-section-title" style="color: var(--color-text-faint);">{{ section.title }}</p>
          <div class="nav-links">
            <NuxtLink
              v-for="link in section.links"
              :key="link.to"
              :to="link.to"
              class="nav-link"
              :style="isActive(link.to)
                ? 'background-color: var(--color-accent-dim); color: var(--color-accent);'
                : 'color: var(--color-text-muted);'"
              @mouseenter="e => { if (!isActive(link.to)) { (e.currentTarget as HTMLElement).style.backgroundColor = 'var(--color-surface-2)'; (e.currentTarget as HTMLElement).style.color = 'var(--color-text)' } }"
              @mouseleave="e => { if (!isActive(link.to)) { (e.currentTarget as HTMLElement).style.backgroundColor = ''; (e.currentTarget as HTMLElement).style.color = 'var(--color-text-muted)' } }"
            >
              <span v-if="isActive(link.to)" class="nav-active-bar" style="background-color: var(--color-accent);" />
              <svg style="width: 1rem; height: 1rem; flex-shrink: 0;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" :d="link.icon" />
              </svg>
              {{ link.label }}
            </NuxtLink>
          </div>
        </div>
      </nav>

      <!-- Footer: theme switcher (dropdown abre para cima) -->
      <div class="sidebar-footer" style="border-top: 1px solid var(--color-border);">
        <ThemeSwitcher drop-up />
      </div>
    </aside>

    <!-- Mobile overlay -->
    <Transition name="fade">
      <div v-if="sidebarOpen" class="overlay" @click="sidebarOpen = false" />
    </Transition>

    <!-- ── Main area ────────────────────────────────────────────────────────── -->
    <div class="main">

      <!-- Header -->
      <header
        class="topbar"
        style="background-color: color-mix(in srgb, var(--color-bg) 85%, transparent); backdrop-filter: blur(12px); border-bottom: 1px solid var(--color-border);"
      >
        <!-- Toggle sidebar (sempre visível) -->
        <button
          class="hamburger"
          style="background-color: var(--color-surface-2);"
          @click="sidebarOpen = !sidebarOpen"
        >
          <svg style="width: 1rem; height: 1rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path v-if="!sidebarOpen" stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            <path v-else stroke-linecap="round" stroke-linejoin="round" d="M11 19l-7-7 7-7M18 19l-7-7 7-7" />
          </svg>
        </button>

        <div style="flex: 1;" />

        <!-- Theme switcher no topbar (quando sidebar está fechado) -->
        <ThemeSwitcher v-if="!sidebarOpen" />
      </header>

      <!-- Content -->
      <main class="content">
        <div class="content-inner">
          <slot />
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
/* ── Wrapper ──────────────────────────────────────────────────────────────── */
.layout {
  height: 100vh;
  overflow: hidden;
  background-color: var(--color-bg);
  color: var(--color-text);
}

/* ── Sidebar: mobile-first (fixed overlay, hidden) ───────────────────────── */
.sidebar {
  position: fixed;
  top: 0; bottom: 0; left: 0;
  z-index: 40;
  width: 240px;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  overflow-x: hidden;
  transform: translateX(-100%);
  transition: transform 0.3s ease-in-out;
}
.sidebar.open { transform: translateX(0); }

/* ── Mobile overlay (only below lg) ──────────────────────────────────────── */
.overlay {
  position: fixed;
  inset: 0;
  z-index: 30;
  background-color: rgba(0, 0, 0, 0.55);
}
@media (min-width: 1024px) {
  .overlay { display: none; }
}

/* ── Main: flex column, fills viewport ───────────────────────────────────── */
.main {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ── Desktop: CSS Grid when sidebar is open ──────────────────────────────── */
@media (min-width: 1024px) {
  .layout.has-sidebar {
    display: grid;
    grid-template-columns: 240px 1fr;
    grid-template-areas: "sidebar main";
  }
  .layout.has-sidebar .sidebar {
    grid-area: sidebar;
    position: relative;
    transform: translateX(0);
  }
  .layout.has-sidebar .main {
    grid-area: main;
    min-height: 0;
  }
}

/* ── Brand ───────────────────────────────────────────────────────────────── */
.brand {
  flex-shrink: 0;
  height: 3.5rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0 1.25rem;
}
.brand-icon {
  width: 1.75rem; height: 1.75rem;
  border-radius: 0.5rem;
  display: flex; align-items: center; justify-content: center;
  font-size: 0.875rem; font-weight: 700;
  font-family: monospace;
  flex-shrink: 0;
}
.brand-name {
  font-size: 0.875rem;
  font-weight: 700;
  letter-spacing: 0.025em;
}

/* ── Nav ─────────────────────────────────────────────────────────────────── */
.sidebar-nav {
  flex: 1;
  overflow-y: auto;
  padding: 1rem 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.nav-section-title {
  padding: 0 0.75rem;
  margin-bottom: 0.5rem;
  font-size: 0.625rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}
.nav-links {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}
.nav-link {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.625rem 0.75rem;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 500;
  transition: background-color 0.15s, color 0.15s;
  position: relative;
  overflow: hidden;
  text-decoration: none;
}
.nav-active-bar {
  position: absolute;
  left: 0; top: 0; bottom: 0;
  width: 2px;
}

/* ── Sidebar footer ──────────────────────────────────────────────────────── */
.sidebar-footer {
  flex-shrink: 0;
  padding: 0.75rem;
  position: relative;
}

/* ── Topbar ──────────────────────────────────────────────────────────────── */
.topbar {
  flex-shrink: 0;
  height: 3.5rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0 1rem;
  z-index: 30;
}
.hamburger {
  width: 2rem; height: 2rem;
  display: flex; align-items: center; justify-content: center;
  border-radius: 0.5rem;
  border: none;
  cursor: pointer;
  color: var(--color-text-muted);
  transition: color 0.15s;
}
.hamburger:hover { color: var(--color-text); }

/* ── Content area ────────────────────────────────────────────────────────── */
.content {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
.content-inner {
  
  margin: 0 auto;
  padding: 1.5rem 1rem;
}
@media (min-width: 640px) {
  .content-inner { padding: 1.5rem 1.5rem; }
}

/* ── Transitions ─────────────────────────────────────────────────────────── */
.fade-enter-active,
.fade-leave-active { transition: opacity 0.25s ease; }
.fade-enter-from,
.fade-leave-to      { opacity: 0; }
</style>

<script setup lang="ts">
import type { WishlistPriority } from '~/stores/finance'
import { useFinanceStore } from '~/stores/finance'

const store = useFinanceStore()
onMounted(() => store.loadFromStorage())

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// ─── Filtros ────────────────────────────────────────────────────────────────

const filterPriority = ref<WishlistPriority | 'all'>('all')
const filterStatus = ref<'all' | 'pending' | 'purchased'>('all')
const sortBy = ref<'priority' | 'price-asc' | 'price-desc' | 'name'>('priority')

const priorityOrder: Record<WishlistPriority, number> = { high: 0, medium: 1, low: 2 }
const priorityConfig: Record<WishlistPriority, { label: string; colorVar: string }> = {
  high:   { label: 'Alta',   colorVar: 'var(--color-danger)' },
  medium: { label: 'Média',  colorVar: 'var(--color-warning)' },
  low:    { label: 'Baixa',  colorVar: 'var(--color-text-muted)' },
}

const filteredItems = computed(() => {
  let items = [...store.wishlist]
  if (filterPriority.value !== 'all') items = items.filter(i => i.priority === filterPriority.value)
  if (filterStatus.value === 'pending') items = items.filter(i => !i.purchased)
  if (filterStatus.value === 'purchased') items = items.filter(i => i.purchased)

  switch (sortBy.value) {
    case 'priority': items.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]); break
    case 'price-asc': items.sort((a, b) => a.estimatedPrice - b.estimatedPrice); break
    case 'price-desc': items.sort((a, b) => b.estimatedPrice - a.estimatedPrice); break
    case 'name': items.sort((a, b) => a.name.localeCompare(b.name)); break
  }
  return items
})

const totalPending = computed(() =>
  store.wishlist.filter(i => !i.purchased).reduce((s, i) => s + i.estimatedPrice, 0)
)
const countPending = computed(() => store.wishlist.filter(i => !i.purchased).length)
const countPurchased = computed(() => store.wishlist.filter(i => i.purchased).length)

// ─── Inline add ─────────────────────────────────────────────────────────────

const adding = ref(false)
const inlineForm = reactive({ name: '', price: '', priority: 'medium' as WishlistPriority, notes: '' })
const inlineNameRef = ref<HTMLInputElement | null>(null)

function startAdd() {
  inlineForm.name = ''
  inlineForm.price = ''
  inlineForm.priority = 'medium'
  inlineForm.notes = ''
  adding.value = true
  nextTick(() => inlineNameRef.value?.focus())
}

function saveInline() {
  const price = parseFloat(inlineForm.price)
  if (!inlineForm.name.trim() || !price || price <= 0) return
  store.addWishlistItem({
    name: inlineForm.name.trim(),
    estimatedPrice: price,
    priority: inlineForm.priority,
    notes: inlineForm.notes.trim() || undefined,
  })
  inlineForm.name = ''
  inlineForm.price = ''
  inlineForm.notes = ''
  nextTick(() => inlineNameRef.value?.focus())
}

function cancelInline() { adding.value = false }

// ─── Edit modal ─────────────────────────────────────────────────────────────

const editing = ref(false)
const editId = ref('')
const editForm = reactive({ name: '', price: '', priority: 'medium' as WishlistPriority, notes: '' })

function openEdit(id: string) {
  const item = store.wishlist.find(i => i.id === id)
  if (!item) return
  editId.value = id
  editForm.name = item.name
  editForm.price = String(item.estimatedPrice)
  editForm.priority = item.priority
  editForm.notes = item.notes || ''
  editing.value = true
}

function saveEdit() {
  const price = parseFloat(editForm.price)
  if (!editForm.name.trim() || !price || price <= 0) return
  store.updateWishlistItem(editId.value, {
    name: editForm.name.trim(),
    estimatedPrice: price,
    priority: editForm.priority,
    notes: editForm.notes.trim() || undefined,
  })
  editing.value = false
}

// ─── Projeção: quando posso comprar ─────────────────────────────────────────

const monthlySavings = computed(() => {
  const keys = Object.keys(store.months).sort()
  if (keys.length < 2) return 0
  const balances = keys.map(k => store.monthTotalIncome(k) - store.monthSummary(k).total)
  const positive = balances.filter(b => b > 0)
  return positive.length > 0 ? Math.round(positive.reduce((s, b) => s + b, 0) / positive.length) : 0
})

function monthsToAfford(price: number) {
  if (monthlySavings.value <= 0) return null
  return Math.ceil(price / monthlySavings.value)
}

function affordDate(price: number) {
  const months = monthsToAfford(price)
  if (!months) return null
  const now = new Date()
  const target = new Date(now.getFullYear(), now.getMonth() + months, 1)
  const MONTH_NAMES_SHORT = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
  return `${MONTH_NAMES_SHORT[target.getMonth()]} ${target.getFullYear()}`
}
</script>

<template>
  <div class="space-y-6">
    <!-- ─── Header ───────────────────────────────────────────────────────── -->
    <div class="flex items-start justify-between gap-4">
      <div>
        <h1 class="text-xl font-bold s-text">Wishlist</h1>
        <p class="text-sm s-muted mt-0.5">Compras futuras e desejos</p>
      </div>
      <button v-if="!adding" @click="startAdd" class="btn btn-primary text-sm">+ Novo item</button>
    </div>

    <!-- ─── Summary ──────────────────────────────────────────────────────── -->
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div class="card p-4">
        <p class="text-xs s-muted mb-1">Total pendente</p>
        <p class="font-mono font-bold text-lg s-text">{{ fmt(totalPending) }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs s-muted mb-1">Itens pendentes</p>
        <p class="font-mono font-bold text-lg" style="color: var(--color-accent);">{{ countPending }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs s-muted mb-1">Já comprados</p>
        <p class="font-mono font-bold text-lg" style="color: var(--color-success);">{{ countPurchased }}</p>
      </div>
      <div class="card p-4">
        <p class="text-xs s-muted mb-1">Economia média/mês</p>
        <p class="font-mono font-bold text-lg" :style="monthlySavings > 0 ? 'color: var(--color-success)' : 'color: var(--color-text-faint)'">
          {{ monthlySavings > 0 ? fmt(monthlySavings) : '—' }}
        </p>
        <p class="text-xs s-faint mt-0.5">base para projeção</p>
      </div>
    </div>

    <!-- ─── Filtros ──────────────────────────────────────────────────────── -->
    <div class="flex flex-wrap gap-3 items-center">
      <select v-model="filterPriority" class="input text-sm" style="max-width: 140px;">
        <option value="all">Todas prioridades</option>
        <option value="high">Alta</option>
        <option value="medium">Média</option>
        <option value="low">Baixa</option>
      </select>
      <select v-model="filterStatus" class="input text-sm" style="max-width: 140px;">
        <option value="all">Todos status</option>
        <option value="pending">Pendentes</option>
        <option value="purchased">Comprados</option>
      </select>
      <select v-model="sortBy" class="input text-sm" style="max-width: 160px;">
        <option value="priority">Ordenar: Prioridade</option>
        <option value="price-desc">Ordenar: Maior preço</option>
        <option value="price-asc">Ordenar: Menor preço</option>
        <option value="name">Ordenar: Nome</option>
      </select>
    </div>

    <!-- ─── Inline add ───────────────────────────────────────────────────── -->
    <div
      v-if="adding"
      class="card p-3 flex flex-wrap gap-2 items-center"
      style="border-color: var(--color-accent-dim);"
    >
      <input
        ref="inlineNameRef"
        v-model="inlineForm.name"
        class="input flex-1 text-sm" style="min-width: 120px;"
        placeholder="Nome do item…"
        @keydown.enter.prevent="saveInline"
        @keydown.esc.prevent="cancelInline"
      />
      <input
        v-model="inlineForm.price"
        class="input text-sm" style="width: 8rem;"
        type="number" step="0.01" placeholder="Preço R$"
        @keydown.enter.prevent="saveInline"
        @keydown.esc.prevent="cancelInline"
      />
      <select v-model="inlineForm.priority" class="input text-sm" style="width: 6rem;">
        <option value="high">Alta</option>
        <option value="medium">Média</option>
        <option value="low">Baixa</option>
      </select>
      <input
        v-model="inlineForm.notes"
        class="input flex-1 text-sm" style="min-width: 100px;"
        placeholder="Obs (opcional)"
        @keydown.enter.prevent="saveInline"
        @keydown.esc.prevent="cancelInline"
      />
      <button @click="saveInline" class="btn btn-primary text-xs" style="padding: 0.375rem 0.75rem;">✓</button>
      <button @click="cancelInline" class="btn btn-ghost text-xs" style="padding: 0.375rem 0.75rem;">✕</button>
    </div>

    <!-- ─── Lista ────────────────────────────────────────────────────────── -->
    <div v-if="filteredItems.length === 0" class="card p-8 text-center">
      <p class="s-muted">Nenhum item na wishlist.</p>
      <button v-if="!adding" @click="startAdd" class="btn btn-primary text-sm mt-4">+ Adicionar primeiro item</button>
    </div>

    <div v-else class="space-y-2">
      <div
        v-for="item in filteredItems" :key="item.id"
        class="card p-4 flex items-start gap-4 transition-opacity"
        :style="item.purchased ? 'opacity: 0.5;' : ''"
      >
        <!-- Toggle comprado -->
        <button
          @click="store.updateWishlistItem(item.id, { purchased: !item.purchased })"
          class="flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all mt-0.5"
          :style="{
            borderColor: item.purchased ? 'var(--color-success)' : 'var(--color-border-2)',
            backgroundColor: item.purchased ? 'var(--color-success)' : 'transparent',
          }"
        >
          <svg v-if="item.purchased" class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </button>

        <!-- Info -->
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-sm font-medium" :class="item.purchased ? 'line-through s-faint' : 's-text'">
              {{ item.name }}
            </span>
            <span
              class="text-xs px-1.5 py-0.5 rounded-md font-medium"
              :style="`background-color: color-mix(in srgb, ${priorityConfig[item.priority].colorVar} 15%, var(--color-surface)); color: ${priorityConfig[item.priority].colorVar};`"
            >{{ priorityConfig[item.priority].label }}</span>
          </div>
          <div class="flex items-center gap-3 mt-1 flex-wrap">
            <span v-if="item.notes" class="text-xs s-faint">{{ item.notes }}</span>
            <span v-if="!item.purchased && affordDate(item.estimatedPrice)" class="text-xs s-muted">
              ~{{ affordDate(item.estimatedPrice) }}
              <span class="s-faint">({{ monthsToAfford(item.estimatedPrice) }} meses)</span>
            </span>
          </div>
        </div>

        <!-- Preço + ações -->
        <div class="flex items-center gap-2 flex-shrink-0">
          <span class="font-mono text-sm font-semibold" :class="item.purchased ? 's-faint' : 's-text'">
            {{ fmt(item.estimatedPrice) }}
          </span>
          <button
            @click="openEdit(item.id)"
            class="p-1 rounded transition-colors s-faint hover:s-text"
            title="Editar"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            @click="store.removeWishlistItem(item.id)"
            class="p-1 rounded transition-colors s-faint hover:s-danger"
            title="Excluir"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- ─── Botão add (bottom) ───────────────────────────────────────────── -->
    <button
      v-if="!adding && filteredItems.length > 0"
      @click="startAdd"
      class="flex items-center gap-2 p-3 rounded-xl border border-dashed text-sm transition-colors w-full"
      style="border-color: var(--color-border); color: var(--color-text-faint);"
      @mouseenter="($el as HTMLElement).style.borderColor = 'var(--color-accent)'; ($el as HTMLElement).style.color = 'var(--color-accent)'"
      @mouseleave="($el as HTMLElement).style.borderColor = 'var(--color-border)'; ($el as HTMLElement).style.color = 'var(--color-text-faint)'"
    >
      <svg style="width: 1rem; height: 1rem;" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
      </svg>
      Adicionar item
    </button>

    <!-- ─── Edit modal ───────────────────────────────────────────────────── -->
    <BaseModal :open="editing" title="Editar item" max-width="28rem" @close="editing = false" @confirm="saveEdit">
      <div class="flex flex-col gap-4">
        <div>
          <label class="label">Nome</label>
          <input v-model="editForm.name" class="input" placeholder="Nome do item" @keydown.enter.prevent="saveEdit" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label">Preço estimado (R$)</label>
            <input v-model="editForm.price" class="input" type="number" step="0.01" @keydown.enter.prevent="saveEdit" />
          </div>
          <div>
            <label class="label">Prioridade</label>
            <select v-model="editForm.priority" class="input">
              <option value="high">Alta</option>
              <option value="medium">Média</option>
              <option value="low">Baixa</option>
            </select>
          </div>
        </div>
        <div>
          <label class="label">Observações</label>
          <input v-model="editForm.notes" class="input" placeholder="Opcional" @keydown.enter.prevent="saveEdit" />
        </div>
        <div class="flex justify-end gap-2 pt-1">
          <button @click="editing = false" class="btn btn-ghost text-sm">Cancelar</button>
          <button @click="saveEdit" class="btn btn-primary text-sm">Salvar</button>
        </div>
      </div>
    </BaseModal>
  </div>
</template>

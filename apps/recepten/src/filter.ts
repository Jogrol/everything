import { reactive } from 'vue'

/** Zoekopdracht en scrollstand blijven staan als je een recept opent en teruggaat. */
export const filter = reactive({ query: '', tag: null as string | null, scroll: 0 })

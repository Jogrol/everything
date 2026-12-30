import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { offerInstall } from '@shared/lib/install'
import { seedDemo } from '@shared/lib/demo'
import '@shared/styles/base.css'
import App from './App.vue'
import AllPage from './AllPage.vue'
import DeckPage from './DeckPage.vue'
import RecipePage from './RecipePage.vue'

seedDemo()
offerInstall('Recepten')

const router = createRouter({
  history: createWebHistory('/recepten/'),
  routes: [
    { path: '/', component: DeckPage },
    { path: '/alle', component: AllPage },
    { path: '/r/:id', component: RecipePage, props: true },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

createApp(App).use(router).mount('#app')

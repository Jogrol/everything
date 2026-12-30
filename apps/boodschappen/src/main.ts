import { createApp } from 'vue'
import { offerInstall } from '@shared/lib/install'
import { seedDemo } from '@shared/lib/demo'
import '@shared/styles/base.css'
import App from './App.vue'

seedDemo()
offerInstall('Boodschappen')
createApp(App).mount('#app')

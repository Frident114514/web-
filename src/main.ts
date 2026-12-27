import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './styles/tokens.css'
import './styles/layout.css'
import './styles/community.css'
import './styles/v3.css'
const app = createApp(App)
app.use(createPinia()).use(router).mount('#app')

import { createRouter, createWebHashHistory } from 'vue-router'
if (location.hash === '#@command:me' || location.hash === '#/@command:me')
  history.replaceState(history.state, '', location.pathname + location.search + '#/me')
export default createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/explore' },
    { path: '/map', name: 'map', component: () => import('../views/MapView.vue') },
    { path: '/explore', name: 'explore', component: () => import('../views/ExploreView.vue') },
    { path: '/post/new', name: 'compose', component: () => import('../views/PostEditorView.vue') },
    { path: '/post/:id', name: 'post', component: () => import('../views/PostDetailView.vue') },
    {
      path: '/post/:id/edit',
      name: 'edit-post',
      component: () => import('../views/PostEditorView.vue'),
    },
    { path: '/author/:publicId', name: 'author', component: () => import('../views/AuthorView.vue') },
    { path: '/me', name: 'me', component: () => import('../views/MyView.vue') },
    { path: '/auth', name: 'auth', component: () => import('../views/AuthView.vue') },
    { path: '/route', name: 'route', component: () => import('../views/RouteView.vue') },
    { path: '/visit/new', name: 'visit', component: () => import('../views/VisitView.vue') },
    { path: '/journal', name: 'journal', component: () => import('../views/JournalView.vue') },
    { path: '/trip/:id', name: 'trip', component: () => import('../views/TripDetailView.vue') },
    { path: '/card/new', name: 'editor', component: () => import('../views/CardEditorView.vue') },
    { path: '/card/:id', name: 'card', component: () => import('../views/CardView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/explore' },
  ],
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    if (to.path !== from.path) return { top: 0 }
  },
})

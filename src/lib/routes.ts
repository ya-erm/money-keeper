import type { Messages } from '#lib/translate/messages.js';

type Route = {
  path: string;
  title: Messages;
};

type RouteKey =
  | 'settings.participants'
  | 'settings.participants.create'
  | 'settings.participants.edit'
  | 'settings.wallets'
  | 'wallets'
  | 'wallets.transfer'
  | 'wallets.list'
  | 'wallets.create'
  | 'wallets.edit'
  | 'debts'
  | 'debts.contacts'
  | 'root'
  | 'login'
  | 'logout'
  | 'register'
  | 'profile'
  | 'groups'
  | 'groups.create'
  | 'accounts'
  | 'accounts.create'
  | 'accounts.list'
  | 'analytics'
  | 'analytics.accounts'
  | 'analytics.accounts.groupings'
  | 'analytics.accounts.groupings.edit'
  | 'analytics.balance'
  | 'analytics.income_expenses'
  | 'analytics.categories'
  | 'analytics.categories.chart'
  | 'categories'
  | 'categories.create'
  | 'repeatings'
  | 'transactions'
  | 'transactions.create'
  | 'transactions.import'
  | 'transactions.import.rules'
  | 'transactions.import.rules.create'
  | 'settings'
  | 'settings.appearance'
  | 'settings.language'
  | 'settings.currency_rates'
  | 'settings.known_places'
  | 'settings.encryption'
  | 'settings.api_tokens'
  | 'settings.import_export'
  | 'settings.changelog'
  | 'settings.logs'
  | 'uikit';

export const routes: { [key in RouteKey]: Route } = {
  'settings.participants.create': { path: '/settings/participants/create', title: 'wallets.new_participant' },
  'settings.participants.edit': { path: '/settings/participants/edit', title: 'wallets.edit_participant' },
  'settings.participants': { path: '/settings/participants', title: 'wallets.participants' },
  'settings.wallets': { path: '/settings/wallets', title: 'wallets.title' },
  'wallets.transfer': { path: '/wallets/transfer', title: 'wallets.transfer' },
  'wallets.list': { path: '/wallets/list', title: 'wallets.list' },
  'wallets.create': { path: '/wallets/create', title: 'wallets.new' },
  'wallets.edit': { path: '/wallets/edit', title: 'wallets.edit_wallet' },
  wallets: { path: '/wallets', title: 'wallets.title' },
  debts: { path: '/debts', title: 'debts.title' },
  'debts.contacts': { path: '/debts/contacts', title: 'debts.contacts' },
  root: {
    path: '/',
    title: 'app.title',
  },
  login: {
    path: '/login',
    title: 'auth.login.title',
  },
  logout: {
    path: '/logout',
    title: 'auth.logout.title',
  },
  register: {
    path: '/register',
    title: 'auth.register.title',
  },
  profile: {
    path: '/profile',
    title: 'auth.profile',
  },
  groups: {
    path: '/settings/groups',
    title: 'groups.title',
  },
  'groups.create': {
    path: '/settings/groups/create',
    title: 'groups.create_group',
  },
  accounts: {
    path: '/accounts',
    title: 'accounts.title',
  },
  'accounts.create': {
    path: '/accounts/create',
    title: 'accounts.create_account',
  },
  'accounts.list': {
    path: '/accounts/list',
    title: 'accounts.title',
  },
  analytics: {
    path: '/analytics',
    title: 'analytics.title',
  },
  'analytics.accounts': {
    path: '/analytics/accounts',
    title: 'analytics.title',
  },
  'analytics.accounts.groupings': {
    path: '/analytics/accounts/groupings',
    title: 'analytics.groupings.title',
  },
  'analytics.accounts.groupings.edit': {
    path: '/analytics/accounts/groupings/edit',
    title: 'analytics.groupings.title',
  },
  'analytics.balance': {
    path: '/analytics/balance',
    title: 'analytics.title',
  },
  'analytics.income_expenses': {
    path: '/analytics/income-expenses',
    title: 'analytics.title',
  },
  'analytics.categories.chart': {
    path: '/analytics/categories/chart',
    title: 'analytics.title',
  },
  'analytics.categories': {
    path: '/analytics/categories',
    title: 'analytics.title',
  },
  categories: {
    path: '/categories',
    title: 'categories.title',
  },
  'categories.create': {
    path: '/categories/create',
    title: 'categories.create_category',
  },
  repeatings: {
    path: '/repeatings',
    title: 'repeatings.title',
  },
  transactions: {
    path: '/transactions',
    title: 'transactions.title',
  },
  'transactions.create': {
    path: '/transactions/create',
    title: 'transactions.new_transaction',
  },
  'transactions.import': {
    path: '/transactions/import',
    title: 'transactions.import.title',
  },
  'transactions.import.rules': {
    path: '/transactions/import/rules',
    title: 'transactions.import.rules.title',
  },
  'transactions.import.rules.create': {
    path: '/transactions/import/rules/create',
    title: 'transactions.import.rules.create',
  },
  settings: {
    path: '/settings',
    title: 'settings.title',
  },
  'settings.appearance': { path: '/settings/appearance', title: 'settings.appearance' },
  'settings.language': {
    path: '/settings/language',
    title: 'settings.select_language',
  },
  'settings.currency_rates': {
    path: '/settings/currency-rates',
    title: 'currency_rates.title',
  },
  'settings.known_places': {
    path: '/settings/known-places',
    title: 'settings.known_places',
  },
  'settings.encryption': {
    path: '/settings/encryption',
    title: 'settings.encryption',
  },
  'settings.import_export': {
    path: '/settings/import-export',
    title: 'settings.import_export',
  },
  'settings.api_tokens': {
    path: '/settings/api-tokens',
    title: 'settings.api_tokens',
  },
  'settings.changelog': {
    path: '/settings/changelog',
    title: 'settings.changelog',
  },
  'settings.logs': {
    path: '/settings/logs',
    title: 'settings.logs',
  },
  uikit: {
    path: '/uikit',
    title: 'settings.uikit',
  },
};

export function findRoute(path: string) {
  return Object.values(routes).find((route) => route.path === path);
}

export function route(key: RouteKey) {
  return routes[key].path;
}

import { browser } from '$app/env';
import { page as state, type Page } from '$app/state';
import { toStore, type Readable } from 'svelte/store';

function snapshot(): Page {
  return {
    data: state.data,
    error: state.error,
    form: state.form,
    params: state.params,
    route: state.route,
    shallow: state.shallow,
    state: state.state,
    status: state.status,
    url: state.url,
  };
}

// Create the browser store outside a component's legacy reactive effect. Sharing
// that effect's context can leave query-only navigations one update behind.
// SSR reads the current request only when the component subscribes during render.
const client = browser ? toStore(snapshot) : undefined;
export const page: Readable<Page> = {
  subscribe(run, invalidate) {
    return (client ?? toStore(snapshot)).subscribe(run, invalidate);
  },
};

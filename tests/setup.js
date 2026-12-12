import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { reloadLeads } from '../src/lib/leads.js';
afterEach(() => { cleanup(); try { localStorage.clear(); } catch { /* none */ } reloadLeads(); });

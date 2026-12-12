import { createContext, useContext, useState, useCallback, useLayoutEffect } from 'react';
import { applyTheme, saveBrand, DEFAULT_BRAND } from './lib/brand.js';
import { initialState } from './lib/data.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

// One state tree. `mut(draft => { ... })` clones, lets you edit freely, then commits.
export function AppProvider({ children }) {
  const [s, setS] = useState(initialState);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const mut = useCallback(fn => setS(p => { const n = structuredClone(p); fn(n); return n; }), []);
  const say = useCallback(m => { setToast(m); setTimeout(() => setToast(''), 2800); }, []);
  const closeModal = useCallback(() => setModal(null), []);
  // New demo: rebuild the demo state and brand from scratch. Leads live in their own storage key and are never touched here.
  const resetDemo = useCallback(() => { setS(() => { const n = initialState(); n.brand = { ...DEFAULT_BRAND }; return n; }); setModal(null); }, []);
  // brand -> CSS variables + localStorage
  useLayoutEffect(() => { applyTheme(s.brand.color); saveBrand(s.brand); }, [s.brand.color, s.brand.name, s.brand.logo]);
  return (
    <Ctx.Provider value={{ s, mut, say, setModal, closeModal, resetDemo }}>
      {children}
      {modal && (
        <div className="modal" onClick={closeModal}>
          <div className="sheet" onClick={e => e.stopPropagation()}>
            {modal}
            <p><button className="btn alt" onClick={closeModal}>Close</button></p>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </Ctx.Provider>
  );
}

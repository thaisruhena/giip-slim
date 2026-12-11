import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Avaliacao } from '../telas/Projeto/Avaliacao';
import { BancoProjetos } from '../telas/BancoProjetos/BancoProjetos';
import { Carteira } from '../telas/Carteira/Carteira';
import { Entrar } from '../telas/Entrar/Entrar';
import { Parametros } from '../telas/Parametros/Parametros';
import { Ficha } from '../telas/Projeto/Ficha';
import { Historico } from '../telas/Projeto/Historico';
import { NovoProjeto } from '../telas/Projeto/NovoProjeto';
import { Parecer } from '../telas/Projeto/Parecer';
import { Projeto } from '../telas/Projeto/Projeto';
import { Proposta } from '../telas/Projeto/Proposta';
import { Resumo } from '../telas/Projeto/Resumo';
import { Sobre } from '../telas/Sobre/Sobre';
import { AuthProvider } from './AuthProvider';
import { Layout } from './Layout';
import { ParametrosProvider } from './ParametrosProvider';
import { RotaProtegida } from './RotaProtegida';

// O Painel usa a biblioteca de gráficos: só é baixado quando a tela abre.
const Painel = lazy(() => import('../telas/Painel/Painel').then((m) => ({ default: m.Painel })));

// HashRouter: o GitHub Pages não reescreve rotas, então elas ficam depois do # (".../giip-slim/#/painel").
export function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/entrar" element={<Entrar />} />
            <Route path="/sobre" element={<Sobre />} />
            <Route element={<RotaProtegida />}>
              <Route element={<ParametrosProvider />}>
                <Route
                  path="/painel"
                  element={
                    <Suspense fallback={<p role="status">Carregando o painel…</p>}>
                      <Painel />
                    </Suspense>
                  }
                />
                <Route path="/carteira" element={<Carteira />} />
                <Route path="/projetos" element={<BancoProjetos />} />
                <Route path="/projetos/novo" element={<NovoProjeto />} />
                <Route path="/projetos/:id" element={<Projeto />}>
                  <Route index element={<Resumo />} />
                  <Route path="ficha" element={<Ficha />} />
                  <Route path="proposta" element={<Proposta />} />
                  <Route path="avaliacao" element={<Avaliacao />} />
                  <Route path="parecer" element={<Parecer />} />
                  <Route path="historico" element={<Historico />} />
                </Route>
                <Route path="/parametros" element={<Parametros />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/painel" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}

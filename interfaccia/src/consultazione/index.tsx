import { Navigate, Route, Routes } from "react-router-dom";
import { Struttura } from "./Struttura";
import { Classifica, Deputati, Home, Punteggi, SchedaSenatore, Sedute } from "./Pagine";

/** Versione pubblica di sola lettura: file statici, nessun accesso, nessun dato degli utenti. */
export default function Consultazione() {
  return (
    <Routes>
      <Route element={<Struttura />}>
        <Route index element={<Home />} />
        <Route path="senatori" element={<Classifica />} />
        <Route path="senatori/:id" element={<SchedaSenatore />} />
        <Route path="sedute" element={<Sedute />} />
        <Route path="deputati" element={<Deputati />} />
        <Route path="punteggi" element={<Punteggi />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

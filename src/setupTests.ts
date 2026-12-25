import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// O padrão, 1 s, é pouco para a troca de tela com a máquina ocupada.
configure({ asyncUtilTimeout: 5_000 });

// O jsdom não implementa showModal/close do <dialog>.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
}

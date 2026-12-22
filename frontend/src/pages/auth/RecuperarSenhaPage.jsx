import React from 'react'
import { Link } from 'react-router-dom'

// A recuperação de senha ainda não existe: depende do envio de e-mail, que é simulado (CLAUDE.md).
// Até 22/12, esta tela aceitava qualquer código e dizia "Senha redefinida!" sem mudar a senha. Agora ela
// diz a verdade. Quando existir, o código precisa ser conferido no servidor, com prazo e limite de tentativas.
export default function RecuperarSenhaPage() {
  return (
    // py-16: deixa livre o canto de cima, onde ficam os botões de letra e de tema
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-16">
      <div className="bg-white border border-gray-200 rounded-2xl p-8 w-full max-w-md">
        <h1 className="text-lg font-medium text-center text-gray-900 mb-3">Esqueceu a senha?</h1>
        <p className="text-sm text-gray-700 max-w-prose mb-3">
          A recuperação de senha pelo site <strong>ainda não está disponível</strong>. Sua senha continua a mesma.
        </p>
        <p className="text-sm text-gray-700 max-w-prose mb-6">
          Fale com a pessoa responsável pelo Agendô no local onde você é atendido ou trabalha. Nunca envie a sua senha por mensagem.
        </p>
        <Link to="/login"
          className="flex items-center justify-center w-full py-2.5 min-h-[44px] mouse:min-h-0 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg transition-colors text-center">
          Voltar ao login
        </Link>
      </div>
    </div>
  )
}

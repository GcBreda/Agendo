// Grade de horários da Agenda, no jeito do Google Agenda: as horas descem pela esquerda,
// cada dia é uma coluna e cada consulta é um bloco na altura do horário em que acontece.
// As contas (posição, sobreposição, fuso de Brasília) ficam em utils/agendaGrade.js, que tem testes.

import React from 'react'
import { DIAS_SEMANA } from '../../utils/agenda'
import { diaDaSemana, horasDaGrade, organizarDia, foraDoExpediente, paraHora, descreverDia } from '../../utils/agendaGrade'

// Altura de 1 hora na grade. Em rem, para crescer junto com o tamanho da letra escolhido.
const REM_POR_HORA = 3
const remDe = minutos => `${(minutos * REM_POR_HORA) / 60}rem`
const SIGLAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export const ESTILO_DO_BLOCO = {
  PENDENTE:   'bg-amber-50 text-amber-800 border-amber-400',
  CONFIRMADO: 'bg-indigo-50 text-indigo-800 border-indigo-500',
  REALIZADO:  'bg-green-50 text-green-700 border-green-500',
  FALTOU:     'bg-gray-100 text-gray-700 border-gray-400',
}

export default function GradeAgenda({ dias, blocos, faixas, hoje, agoraMin, rotulos, onAbrir, onEscolherDia }) {
  const faixasDoDia = dia => faixas.filter(f => f.diaSemana === DIAS_SEMANA[diaDaSemana(dia)])
  const blocosVisiveis = blocos.filter(b => dias.includes(b.dia))
  const { inicio, fim } = horasDaGrade(blocosVisiveis, dias.flatMap(faixasDoDia))

  // Uma linha e um rótulo por hora cheia. A última hora não precisa: é a borda de baixo do cartão.
  const horas = []
  for (let h = inicio; h < fim; h += 60) horas.push(h)

  const colunas = { gridTemplateColumns: `3.5rem repeat(${dias.length}, minmax(0, 1fr))` }
  const altura = { height: remDe(fim - inicio) }

  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-clip">

      {/* Cabeçalho com os dias, preso no alto enquanto a página rola. Tocar num dia abre a visão Dia.
          Na visão Dia ele não aparece: o dia já está no título e na faixa de dias.
          -top-4 lg:-top-5 desconta o espaço interno do <main> (p-4 lg:p-5, no DashboardLayout); com top-0
          o cabeçalho pararia 16 a 20 px abaixo do topo e a grade apareceria rolando por cima dele. */}
      {dias.length > 1 && (
        <div className="sticky -top-4 lg:-top-5 z-20 grid bg-white border-b border-gray-200" style={colunas}>
          <div />
          {dias.map(dia => (
            <button key={dia} type="button" onClick={() => onEscolherDia(dia)}
              aria-label={`Ver só ${descreverDia(dia)}`}
              className="py-1.5 flex flex-col items-center gap-0.5 border-l border-gray-100 hover:bg-gray-50">
              <span className={`text-xs font-medium ${dia === hoje ? 'text-indigo-700' : 'text-gray-500'}`}>
                {SIGLAS[diaDaSemana(dia)]}
              </span>
              <span className={`w-8 h-8 flex items-center justify-center rounded-full text-base font-semibold
                ${dia === hoje ? 'bg-indigo-600 text-white' : dia < hoje ? 'text-gray-500' : 'text-gray-900'}`}>
                {Number(dia.slice(8))}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Corpo: horas à esquerda e uma coluna por dia.
          O pt-2 é uma folga no alto, para o rótulo da primeira hora não ficar cortado pela metade. */}
      <div className="grid" style={colunas}>
        <div className="pt-2" aria-hidden="true">
          <div className="relative" style={altura}>
            {horas.map(h => (
              <span key={h} className="absolute right-2 -translate-y-1/2 text-xs leading-4 text-gray-500"
                style={{ top: remDe(h - inicio) }}>
                {paraHora(h)}
              </span>
            ))}
          </div>
        </div>

        {dias.map(dia => (
          <div key={dia} className="pt-2 border-l border-gray-100">
            <div className="relative" style={altura}>

              {/* Fora do expediente: cinza. Dentro dele e sem consulta: horário livre, em branco */}
              {foraDoExpediente(faixasDoDia(dia), inicio, fim).map(t => (
                <div key={t.inicio} className="absolute inset-x-0 bg-gray-50"
                  style={{ top: remDe(t.inicio - inicio), height: remDe(t.fim - t.inicio) }} />
              ))}

              {horas.map(h => (
                <div key={h} className="absolute inset-x-0 border-t border-gray-100" style={{ top: remDe(h - inicio) }} />
              ))}

              {/* Consultas: a altura do bloco é a duração; as que se sobrepõem dividem a largura */}
              {/* Consulta que já começou e ainda não tem presença registrada: ponto âmbar e
                  "Registrar presença" no lugar do horário (que a posição na grade já mostra). */}
              {organizarDia(blocosVisiveis.filter(b => b.dia === dia)).map(b => {
                const aguarda = !!rotulos.aguarda?.(b)
                return (
                <button key={b.id} type="button" onClick={() => onAbrir(b)}
                  aria-label={`${paraHora(b.inicio)} às ${paraHora(b.fim)}, ${b.paciente?.usuario?.nome}, ${rotulos.tipo(b)}, ${rotulos.status(b).nome}${aguarda ? ', aguarda o registro de presença' : ''}`}
                  className={`absolute z-[1] flex flex-col overflow-hidden rounded-md border-l-4 px-1.5 py-0.5 text-left
                    hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
                    ${ESTILO_DO_BLOCO[b.status] || ESTILO_DO_BLOCO.PENDENTE}`}
                  style={{
                    top: `calc(${remDe(b.inicio - inicio)} + 1px)`,
                    height: `calc(${remDe(b.fim - b.inicio)} - 2px)`,
                    left: `calc(${(b.coluna / b.colunas) * 100}% + 2px)`,
                    width: `calc(${100 / b.colunas}% - 4px)`,
                  }}>
                  {aguarda && <span aria-hidden="true" className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500" />}
                  <span className={`truncate text-xs leading-4 font-semibold ${aguarda ? 'pr-2.5' : ''}`}>{b.paciente?.usuario?.nome}</span>
                  {aguarda
                    ? <span className="truncate text-xs leading-4 font-medium">Registrar presença</span>
                    : <span className="truncate text-xs leading-4 opacity-80">{paraHora(b.inicio)}–{paraHora(b.fim)}</span>}
                </button>
                )
              })}

              {/* Linha vermelha do horário de agora, só na coluna de hoje */}
              {dia === hoje && agoraMin >= inicio && agoraMin <= fim && (
                <div className="absolute inset-x-0 z-10 pointer-events-none" style={{ top: remDe(agoraMin - inicio) }}>
                  <div className="relative border-t-2 border-red-500">
                    <span className="absolute -left-1.5 -top-[7px] w-3 h-3 rounded-full bg-red-500" />
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

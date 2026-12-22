export default {
  content: ['./index.html', './src/**/*.{js,jsx}'] ,
  // Tema escuro ligado pela classe "dark" no <html> (TemaContext), e não só pelo sistema:
  // assim a pessoa pode escolher claro, escuro ou automático. As cores escuras estão em src/tema-escuro.css.
  darkMode: 'class',
  theme: {
    extend: {
      // mouse: "a partir de 640 px E com mouse" (pointer: fine). É o que devolve o tamanho de computador aos
      // botões e links que têm 44 px no celular: min-h-[44px] mouse:min-h-0. Antes era sm: (só a largura), e o
      // celular deitado e o tablet, que são de toque, ficavam com os alvos pequenos do computador.
      // Vem depois de sm, md e lg no CSS final, então ganha deles.
      screens: {
        mouse: { raw: '(min-width: 640px) and (pointer: fine)' }
      },
      // Entrada suave da janela do guia "Como usar". Usada só com motion-safe:, que respeita
      // quem pediu ao sistema menos movimento na tela.
      keyframes: {
        surgir: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } }
      },
      animation: { surgir: 'surgir 180ms ease-out' }
    }
  } ,
  plugins: []
}

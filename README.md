# Portfólio de Paulo Marioto

Site pessoal com desenhos em ASCII feitos no navegador, em português e inglês.

No ar em https://paulomarioto.vercel.app

## Rodar

Precisa de Node.js 22 ou mais novo.

```bash
npm install
npm run dev
```

O site abre em http://localhost:3000. O inglês fica em `/en`.

## Formulário de contato

O envio usa o [Resend](https://resend.com). Copie `.env.example` para `.env.local` e preencha:

| Variável               | Para quê                                      |
| ---------------------- | --------------------------------------------- |
| `RESEND_API_KEY`       | Chave da API do Resend                        |
| `CONTACT_TO_EMAIL`     | Endereço que recebe as mensagens              |
| `CONTACT_FROM_EMAIL`   | Remetente, em um domínio verificado no Resend |
| `NEXT_PUBLIC_SITE_URL` | Endereço público do site                      |

Sem as três primeiras, o formulário avisa que não conseguiu enviar e indica o LinkedIn.

O limite de 5 mensagens a cada 10 minutos por visitante fica na memória de cada instância do servidor.

## Como está organizado

| Caminho             | Conteúdo                                       |
| ------------------- | ---------------------------------------------- |
| `messages/`         | Todos os textos, um arquivo por idioma         |
| `src/content/`      | Projetos, links e tecnologias                  |
| `src/components/`   | Interface                                      |
| `src/lib/ascii/`    | Motor dos desenhos em ASCII                    |
| `scripts/ascii.mjs` | Transforma imagens nos dados usados pelo motor |

Os desenhos são feitos em canvas, sem biblioteca 3D. Um único loop anima a 60 quadros por segundo só o que está na tela e redesenha só os caracteres que mudaram. O retrato usa WebGL, ou canvas 2D quando ele não existe. Aparelhos que não acompanham caem para 30 quadros, e quem prefere menos movimento vê um quadro parado.

Para trocar o retrato ou a tela do RabbitMQ Flow, substitua a imagem em `src/assets` e rode `npm run ascii`.

## Verificar

```bash
npm run lint
npm run typecheck
npm run build
npm run test:e2e
```

Os testes usam um servidor local no lugar do Resend, então nenhum e-mail é enviado.

## Créditos

Ilustração original do retrato: nyurei.

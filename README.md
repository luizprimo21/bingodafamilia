# 🎄 Bingo da Família

Bingo de 75 números para jogar em família pelo celular.

- **Jogadores** abrem o link, digitam o nome e recebem uma cartela. Eles marcam os números que o organizador fala em voz alta e gritam "BINGO!".
- **Admin** abre o link secreto, sorteia os números, vê quem completou e confirma o vencedor.

Tecnologia: Vite + React + TypeScript, Firebase (Firestore e login anônimo, no plano gratuito) e Netlify.

---

## 1. Criar o projeto no Firebase (uma vez só)

1. Acesse <https://console.firebase.google.com> e clique em **Adicionar projeto** (pode desativar o Google Analytics).
2. **Authentication**: menu *Criação → Authentication → Vamos começar → Método de login → Anônimo → Ativar → Salvar*.
3. **Firestore**: menu *Criação → Firestore Database → Criar banco de dados*. Escolha a região `southamerica-east1` (São Paulo) e o **modo de produção**.
4. **Regras de segurança**: no Firestore, abra a aba **Regras**, apague tudo, cole o conteúdo do arquivo [`firestore.rules`](firestore.rules) e clique em **Publicar**.
5. **App web**: na *Visão geral do projeto*, clique no ícone **`</>`**, dê um nome (ex.: `bingo`) e registre. Guarde os valores de `firebaseConfig` que aparecem (`apiKey`, `authDomain` etc.).

## 2. Criar a chave secreta do admin

1. Gere uma chave longa e difícil de adivinhar. No Terminal do Mac:
   ```bash
   openssl rand -hex 16
   ```
   (Exemplo de resultado: `9f2c4e7a1b3d5f6e8a0c2b4d6f8e1a3c`.)
2. No Firestore, aba **Dados**: *Iniciar coleção*
   - ID da coleção: `adminKeys`
   - ID do documento: **a sua chave** (cole aqui)
   - Campo: `ok`, tipo boolean, valor `true` → **Salvar**
3. O seu link de admin será:
   `https://SEU-SITE.netlify.app/admin#SUA-CHAVE`

   Guarde esse link só para você: quem tiver o link consegue sortear. Para trocar a chave, apague o documento em `adminKeys` e crie outro.

## 3. Rodar no computador (opcional, para testar)

```bash
cp .env.example .env
```

Preencha o `.env` com os valores do passo 1.5 e rode:

```bash
npm install
```

```bash
npm run dev
```

- Jogador: <http://localhost:5173>
- Admin: <http://localhost:5173/admin#SUA-CHAVE>

Testes da lógica do jogo:

```bash
npm test
```

## 4. Publicar no Netlify

1. Suba esta pasta para um repositório no GitHub.
2. No Netlify: *Add new site → Import an existing project → GitHub* e escolha o repositório. O build já vem configurado pelo `netlify.toml`.
3. Em *Site configuration → Environment variables*, crie as 6 variáveis do `.env.example` com os valores do Firebase.
4. Faça o deploy (ou *Trigger deploy*, se ele já tiver rodado sem as variáveis).
5. Opcional: em *Domain management*, troque o nome do site (ex.: `bingo-da-familia.netlify.app`).
6. No Firebase: *Authentication → Configurações → Domínios autorizados → Adicionar domínio* e cole o endereço do Netlify (sem `https://`).

A partir daí, cada alteração enviada ao GitHub é publicada sozinha.

---

## Como jogar

**Antes de começar:** abra o link de admin no seu celular e mande para a família o link dos jogadores (o botão *Copiar link dos jogadores* fica no fim da tela de admin).

1. Cada pessoa abre o link, digita o nome e entra. Se o nome já estiver em uso, o app pede outro.
2. Você toca em **Começar rodada**. Todos recebem uma cartela nova, e a rodada sempre começa valendo **LINHA** (horizontal, vertical ou diagonal; a estrela do centro é livre).
3. Toque em **🎱 Sortear** e leia o número em voz alta. Se tocar sem querer, use **↩ Desfazer último**.
4. Os jogadores marcam os números na cartela tocando neles (tocar de novo desmarca).
5. Quando alguém completa com números que realmente saíram, aparece o alerta **🔔 Completaram** na sua tela. Quem gritar BINGO: toque no nome e confira a cartela.
   - 🟢 marcado e sorteado · 🔴 marcado mas não saiu · ⚪ não marcado. A linha vencedora fica com contorno dourado.
   - Número que saiu mas não foi marcado **não conta**.
6. Toque em **Confirmar vencedor**: todos os celulares comemoram. Se outra pessoa completou no mesmo número, confirme ela também (empate).
7. Depois de cada linha, escolha como seguir:
   - **Continuar valendo MAIS UMA LINHA** (2ª linha, 3ª linha… quantas vezes quiser) ou **Continuar valendo CARTELA CHEIA**, com as mesmas cartelas e os mesmos números. Quem já ganhou continua jogando, mas precisa completar uma linha **nova**.
   - **Encerrar rodada**.
8. **Começar rodada** de novo distribui cartelas novas, e ninguém precisa digitar o nome outra vez.

**Outras funções do admin**
- Tocar num jogador mostra **Remover jogador**.
- **Novo jogo** apaga todos os jogadores e o histórico (para um próximo encontro).

**Bom saber**
- Os jogadores **não** veem os números sorteados: eles ficam num lugar do banco que só o admin consegue ler.
- Quem entra com a rodada em andamento recebe a cartela já com os números sorteados marcados. Isso acontece pelo celular do admin, então mantenha a tela de admin aberta.
- Recarregar a página ou fechar o navegador não perde a cartela: a identidade fica salva no celular. Abrir em aba anônima ou em outro navegador conta como outro jogador.
- A tela fica acesa durante a rodada, nos navegadores que permitem.

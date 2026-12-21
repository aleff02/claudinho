# Laudo de Avaria — Frota

App web (celular) para os frotas registrarem avarias por placa e justificarem o reparo.
Tudo cai numa planilha Google única, separada por fornecedor (Pneus, Vidros, Funilaria, etc.).

- **Formulário (frotas):** `https://aleff02.github.io/claudinho/laudo/`
- **Painel (gestão):** `https://aleff02.github.io/claudinho/laudo/#painel`

## Ativar o site (uma vez)
GitHub > repositório **claudinho** > Settings > Pages > Source: *Deploy from a branch* > Branch `main`, pasta `/docs` > Save.

## Envio direto para o GitHub (recomendado)
Os dados vão para um repositório **privado** separado (`aleff02/laudos-avaria`): cada laudo vira `laudos/AAAA-MM/PROTOCOLO.json` e as fotos ficam em `fotos/AAAA-MM/`.

1. Crie o repositório privado **laudos-avaria** (com README, para já ter a branch `main`).
2. Crie um token *fine-grained* em GitHub > Settings > Developer settings > Personal access tokens > Fine-grained:
   - Repository access: **Only select repositories** > `laudos-avaria` (somente ele)
   - Permissions > Repository > **Contents: Read and write** (nada mais)
3. Mande aos frotas o link `https://aleff02.github.io/claudinho/laudo/#gh=SEU_TOKEN`. Ao abrir, o token fica salvo no celular e some da barra de endereço.
4. Painel: `https://aleff02.github.io/claudinho/laudo/#painel&gh=SEU_TOKEN`.

O token não fica no código (o repositório do site é público). Se o link vazar, revogue o token e gere outro.

## Alternativa: base no Google Sheets
1. Crie uma planilha Google nova (ex.: "Base Laudos de Avaria").
2. Extensões > Apps Script > apague o conteúdo e cole `apps-script/Code.gs`.
3. Troque `PAINEL_KEY` por uma senha sua.
4. Implantar > Nova implantação > tipo **App da Web** > Executar como **Eu** > Acesso **Qualquer pessoa** > Implantar > autorize.
5. Copie a URL que termina em `/exec` e cole em `CONFIG.API_URL` no `index.html` (linha "CONFIGURAÇÃO").

Sem a URL configurada o app funciona em **modo local**: salva no aparelho, exporta Excel e manda resumo por WhatsApp.

Fotos vão para a pasta do Drive "Laudos de Avaria - Fotos" e o link fica na planilha.

## Van e Desmobilização
- **Van** (só aparece nas lojas de aeroporto): checklist de vistoria com condições externas, internas (inclui TV), mecânicas e funcionais, documentação e segurança, avarias e observações, resultado da vistoria. Cada item é OK / NC / NA. **Vídeo 360° obrigatório** do carro (até 40 s, gravado no próprio app; sem fotos). No GitHub o vídeo é salvo em pedaços (`fotos/AAAA-MM/PLACA_PROTO_van-video.mp4.pNN`) e o painel de gestão junta e reproduz na ficha da placa.
- **Desmobilização** (todas as lojas): envio ou recebimento, datas, origem/destino, danos marcados no desenho do carro (R/A/D), combustível, pneus, acessórios (S/N), fotos do carro, observações e assinatura do transportador e do responsável (RAC/SMV).
- Os dois geram um **PDF** no próprio aparelho (botão na tela final) com os dados, fotos e assinaturas. O PDF usa a biblioteca `jspdf.umd.min.js` (guardada junto do app).
- No app Android, o PDF é salvo em Downloads (`MainActivity.kt` ajustado para o tipo PDF: precisa gerar um APK novo).

## Moover (saída do carro)
Tipo de checklist em todas as lojas: placa, odômetro (obrigatório), fotos da placa e do hodômetro, nome, foto da CNH e assinatura do condutor, nome, foto do crachá e assinatura de quem liberou. No painel fica na aba **Moover**.

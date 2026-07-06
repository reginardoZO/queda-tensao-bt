# Queda de Tensão · Cabos BT

Calculadora de queda de tensão para cabos de baixa tensão, pelo método Southwire (impedância efetiva):

> QT = k · I · (R·cosφ + X·senφ) · L / (1000 · n), com k = √3 (trifásico, F-F) ou 2 (monofásico)

- R e X conforme NEC Chapter 9, Table 9 (condutores a 75 °C em eletroduto PVC)
- Ampacidade de referência: NEC 310.16, coluna 75 °C, sem fatores de correção
- Limite adotado: 5 % de queda de tensão
- Sugestão automática do menor cabo (ou nº de cabos por fase) que atende

**Ferramenta de apoio** — o dimensionamento final deve ser verificado por engenheiro responsável.

## Executar

Aplicação estática (React via CDN + Babel standalone, sem build). Basta servir a pasta e abrir `index.html` — ou acessar a versão publicada no GitHub Pages.

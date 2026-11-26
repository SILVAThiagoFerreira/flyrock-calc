# Flyrock Calc

Calculadora web de *flyrock* para furos carregados (algoritmo **Stemmed Hole**), replicando a janela do Flyrock Calc.
É um site estático: não precisa de servidor nem de instalação.

**Página publicada:** https://silvathiagoferreira.github.io/flyrock-calc/

## Como rodar localmente

Os módulos ES não funcionam abrindo o `index.html` direto do disco (`file://`). Use um servidor local:

```powershell
cd "caminho\da\pasta\FLYROCK CALCULATOR"
python -m http.server 8080
```

Depois abra `http://localhost:8080`.

## Testes

```powershell
node --test tests/calc.test.mjs
```

Os testes cobrem o cálculo (incluindo o exemplo da tela de referência), a validação e os avisos.

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | Estrutura da janela, sem lógica. |
| `css/styles.css` | Aparência (fontes de sistema, cores, layout desktop e versão estreita). |
| `js/config.js` | Valores iniciais, unidades, presets de densidade e **constantes do modelo**. |
| `js/calc.js` | Cálculo puro (sem DOM), entradas e saídas em SI. |
| `js/validate.js` | Validação. Erros bloqueiam o cálculo; nada é corrigido em silêncio. |
| `js/app.js` | Interface: formulário, unidades, diagrama do furo (arraste as alças), exportação. |
| `tests/calc.test.mjs` | Testes automatizados. |

## Funcionalidades

- Entradas com seletor de unidade (Metres, Millimetres, Feet, Inches; Kilograms, Pounds, Tonnes; g/cc, kg/m³, lb/ft³). Trocar a unidade converte o valor digitado.
- Vírgula ou ponto decimal aceitos.
- Diagrama do furo à esquerda: as alças de *stemming* e *air* podem ser arrastadas (ou ajustadas com as setas do teclado).
- Checkbox *Charge Has Air Section*.
- Ao mudar *Length*, *Stemming* ou *Air* (digitando ou arrastando as alças), a carga ocupa o restante do furo (`Length − Stemming − Air`) e o *Charge Wt.* passa a ser densidade × volume da carga. Editar *Charge Length* ou *Charge Wt.* manualmente desativa esse ajuste automático.
- ▾ ao lado de *Density* com presets de explosivos (`config.js`).
- Faixa **Compliant** / **Not Compliant** comparando a distância segura mínima com o *Clearance*.
- **Create Charge Rule From Settings** baixa um `.json` com entradas e saídas, com data e hora no nome do arquivo.

## Modelo de cálculo (importante)

O software de referência não é público e a janela não mostra as equações. O modelo deste repositório é uma **reconstrução**, calibrada para reproduzir os valores da tela de referência:

| Saída | Fórmula usada |
| --- | --- |
| Collar Range | `260 · d(pol)^(2/3)` em pés → metros (Lundborg / Kirra), × `collarCalibration` (0,9684), + ajustes de colar e elevação |
| Face Range | Alcance de colar × (Stemming / Min. Burden), + ajustes de face e elevação |
| Maximum Height | Alcance de colar × `heightRatio` (0,655) |
| Min. Safe Distance | Safety Factor × Collar Range |
| Compliant | Distância segura mínima ≤ Clearance |
| Scaled Burden | Safety Factor × Min. Burden / Charge Wt.^(1/3) |
| Collar SDoB | (Stemming / Min. Burden) × Charge Length / Charge Wt.^(1/3) |
| Probability From Collar | exp(−(Exceed Distance / (`probabilityScale` × Collar Range))²) |

Com os valores da tela de referência: Collar 224, Face 153, Max. Height 147, Min. Safe 449, Compliant, SDoB 1,042, Probability 2%. *Scaled Burden* sai 1,242 (a tela mostra 1,243, diferença de arredondamento).

**Antes de usar em campo, valide as equações contra o software original ou a documentação do fabricante.** Os coeficientes ficam em `js/config.js`, na seção `model`.

## Publicação no GitHub Pages

O repositório é publicado a partir da branch `main`, pasta raiz. O arquivo `.nojekyll` desativa o processamento Jekyll.

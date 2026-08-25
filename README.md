# Cartera Design

Aplicación que traduce la doctrina de grandes inversores en criterios cuantitativos
verificables, los cruza con dónde están hoy las valoraciones sectoriales, y devuelve
una cartera de N posiciones que se puede auditar línea a línea.

> **No es asesoramiento financiero.** Implementa criterios publicados por terceros
> sobre datos de terceros. Ni los criterios ni los datos son infalibles, y ninguno de
> los inversores citados ha avalado esta implementación.

## Arrancar

```bash
npm install
npm run dev          # http://localhost:3000
```

Sin configurar nada arranca con el **proveedor simulado**: un universo determinista de
252 empresas **ficticias** con doce ejercicios de estados financieros coherentes. Sirve
para desarrollar y testear el motor sin red y sin clave; la interfaz lo anuncia con una
banda permanente.

Para datos reales:

```bash
cp .env.example .env.local
# CARTERA_PROVIDER=fmp
# FMP_API_KEY=tu_clave    → https://site.financialmodelingprep.com/developer/docs
```

```bash
npm test         # 53 tests del motor
npm run build
npm run typecheck
```

## Las cuatro superficies

| Ruta | Qué hace |
|---|---|
| `/` | Los cinco asesores, con su doctrina citada y cuántos valores pasan sus criterios |
| `/asesor/[id]` | Ranking filtrable + cartera propuesta con topes de concentración |
| `/sectores` | Cuadrante de valoración contra la propia historia × dirección de fundamentales |
| `/activo/[ticker]` | Puertas, percentiles por factor, DCF con matriz de sensibilidad, doce ejercicios |
| `/metodo` | Las fórmulas, explicadas |

## El motor

Seis etapas, en `src/engine/`. Los criterios duros eliminan y los blandos puntúan, y
están separados a propósito: en una sola suma ponderada, una empresa endeudadísima se
cuela en la cartera solo por estar muy barata.

```
0  Universo        capitalización, liquidez, histórico mínimo
1  Puertas         criterios booleanos del asesor          gates.ts
2  Normalización   z robusto contra la mediana del sector  stats.ts
3  Pilares         valoración · calidad · solidez · crecimiento · retorno
4  Mezcla          pesos del asesor + margen de seguridad  score.ts
5  Ajustes         Q · P · C sobre el percentil            score.ts
```

**Etapa 2 — por qué mediana y MAD.** Una sola empresa con PER 900 desplaza la media de
todo su sector y contamina la puntuación de las demás. La mediana ni se entera.

```
z_f(i) = clip( s_f · ( x_f(i) − mediana_S(f) ) / ( 1,4826 · MAD_S(f) ) , −3 , +3 )
```

**Etapa 5 — los tres ajustes que casi ningún screener aplica.**

```
Score(i) = S_g(i) · Q(i) · ( 1 − P_g(i) ) · C(i)

Q  √(factores disponibles / relevantes), suelo 0,60   impide que faltar datos parezca perfección
P  penalización por rozar una puerta, tope 0,40       hace posible el modo blando
C  0,9 + 0,2·(1 − σ(ROIC 5a)/media(ROIC 5a))          premia el negocio predecible
```

**Puertas duras contra blandas.** En modo blando, incumplir *dentro* de la tolerancia
declarada penaliza en proporción al desvío — deuda/EBITDA 3,1 con umbral 3,0 sobrevive
con un pellizco. Incumplir *por encima* de ella elimina igualmente: que sea blando no
significa que sea ciego. El rigor se cambia desde la interfaz.

**Margen de seguridad.** Descuento de *owner earnings*, la métrica que Buffett define en
el apéndice de la carta de 1986. La ficha de cada activo no enseña un número sino una
matriz de sensibilidad `r × g`, porque un DCF es una opinión disfrazada de aritmética.

## Los asesores

Cada uno es un fichero declarativo en `src/playbooks/`: doctrina citada con su fuente,
puertas y pesos por pilar. Añadir un inversor es escribir un fichero; no se toca el motor.

| Asesor | Estilo | Puertas |
|---|---|---|
| Benjamin Graham | Value profundo | PER 3a < 15 · P/VC < 1,5 · current ratio > 2 · BPA positivo 10 años |
| Warren Buffett | Calidad con foso | ROE > 15 % · deuda neta/EBITDA < 3 · FCF positivo 8 de 10 · MoS > 25 % |
| Peter Lynch | Crecimiento a precio razonable | PEG < 1 · CAGR BPA entre 10 % y 30 % · inventario |
| Joel Greenblatt | Fórmula mágica | EBIT/EV + ROC, sin financieras ni utilities |
| Terry Smith | Calidad y quietud | ROCE > 15 % · margen bruto > 40 % · conversión a caja > 90 % |

Cada ficha separa explícitamente **qué es criterio publicado y qué es operacionalización
nuestra**. Graham dejó umbrales numéricos por escrito y la traducción es casi literal;
Buffett nunca los publicó, así que los números son interpretación y la aplicación lo dice.

> El PER < 15 es de **Graham** (*El inversor inteligente*, cap. 14), no de Buffett.
> Buffett lo heredó en su etapa temprana y lo abandonó bajo la influencia de Munger y
> Fisher. Por eso son dos asesores distintos con puertas distintas.

## Research sectorial

La pregunta útil no es si un sector está barato, sino si está barato **respecto a lo que
él mismo ha cotizado**. El petróleo a EV/EBIT 12 puede estar carísimo y el software a 30
puede estar regalado.

```
SOS = 0,35·V_hist + 0,20·V_rel + 0,25·F + 0,10·M + 0,10·N
```

`N` (narrativa y catalizadores) aparece **sin puntuación** a propósito: requiere una
fuente de noticias que todavía no está conectada, y preferimos dejar el hueco visible
antes que inventar un número. Su peso se reparte entre los demás componentes.

**Trampa de valor**: barato contra su historia **y** con los márgenes cayendo de verdad.
Es donde muere el dinero de los inversores de valor impacientes, y la aplicación lo marca.

## Datos

`src/data/` define `MarketDataProvider` y dos implementaciones. Todos los importes se
normalizan **a euros en el proveedor**, antes de llegar al motor: mezclar una
capitalización en euros con un beneficio en coronas suecas no da un número algo
impreciso, da un margen de seguridad once veces mayor del real, y ese valor acaba el
primero del ranking.

La caché en disco (`.cache/`) respeta los límites de los planes gratuitos: cotizaciones
1 día, fundamentales 7 días.

> **El adaptador de FMP no se ha podido ejecutar contra la API real**: el entorno donde
> se escribió no tiene salida a internet. La forma de las respuestas viene de la
> documentación pública. La primera vez que lo uses con una clave, conviene verificar
> los nombres de campo — si algo baila, se arregla en `src/data/fmp.ts` y en ningún otro
> sitio.

## Pendiente

- Criptomonedas, con su propio modelo de puntuación (no existe PER ni ROIC).
- La capa de narrativa del SOS, con fuentes de noticias citadas y fechadas.
- Volatilidad real a partir de series diarias, en lugar del proxy por variabilidad del ROIC.
- Backtesting: aplicar cada asesor a datos de hace N años y ver qué habría pasado.

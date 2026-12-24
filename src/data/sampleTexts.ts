import { SupportedLanguage } from '../types/reader';

export interface SampleDocumentPreset {
  id: string;
  language: SupportedLanguage;
  languageLabel: string;
  title: string;
  subtitle: string;
  markdown: string;
}

export const SAMPLE_DOCUMENTS: SampleDocumentPreset[] = [
  {
    id: 'sample-es',
    language: 'es',
    languageLabel: 'Español',
    title: 'El arte de leer en contexto',
    subtitle: 'Ensayo breve rico en conectores discursivos en español',
    markdown: `# El arte de leer en contexto

Aprender un idioma mediante listas aisladas de palabras suele producir resultados frágiles. Sin embargo, cuando descubrimos vocabulario dentro de una historia real, nuestra memoria asocia cada expresión con una escena concreta. Por lo tanto, la lectura activa transforma el estudio pasivo en un ejercicio vivo.

Al principio, es natural encontrar frases ambiguas o giros desconocidos. No obstante, el propio párrafo ofrece pistas suficientes para deducir el significado sin detenerse en cada línea. De hecho, los lectores constantes desarrollan intuición gramatical antes de memorizar reglas formales.

> La comprensión profunda no nace de traducir palabra por palabra, sino de captar cómo se enlazan las ideas entre sí.

Por otro lado, los conectores cumplen una función decisiva en cualquier texto. Gracias a ellos sabemos cuándo un autor introduce una causa, matiza un argumento o anuncia una conclusión. En cambio, cuando ignoramos esos puentes lógicos, incluso las oraciones breves pierden cohesión.

A pesar de las distracciones digitales actuales, dedicar veinte minutos diarios a la lectura atenta genera avances notables. Además, alternar entre distintos géneros literarios amplía el registro expresivo mientras mantiene despierta la curiosidad.`,
  },
  {
    id: 'sample-en',
    language: 'en',
    languageLabel: 'English',
    title: 'Why Context Beats Rote Memorization',
    subtitle: 'Short essay packed with English transitions and prepositions',
    markdown: `# Why Context Beats Rote Memorization

Many language learners spend months reviewing isolated flashcards; however, they still hesitate whenever they have to build a natural sentence. Because words rarely live alone, memorizing definitions without context leaves gaps between grammar and real communication. Therefore, reading authentic texts remains one of the fastest paths toward fluency.

At first, unfamiliar idioms might slow you down throughout a chapter. Nevertheless, recurring patterns gradually become transparent as long as you keep moving forward. For instance, noticing how authors link contrasting arguments teaches nuance far better than rigid tables.

> Fluency grows when you pay attention to the bridges between ideas rather than isolated bricks.

On the other hand, passive skimming can let subtle connectors slip past your attention. By contrast, interactive cloze reading invites you to predict missing transitions before checking the answer. As a result, your brain actively reconstructs the logic behind every paragraph.

In spite of busy schedules, even a couple of pages every evening builds lasting momentum. Furthermore, switching between essays, fiction, and technical articles exposes you to versatile phrasing across diverse situations.`,
  },
  {
    id: 'sample-pt',
    language: 'pt',
    languageLabel: 'Português',
    title: 'A força da leitura ativa no aprendizado',
    subtitle: 'Texto em português com conectivos e expressões de transição',
    markdown: `# A força da leitura ativa no aprendizado

Estudar vocabulário fora de contexto pode parecer produtivo nos primeiros dias; no entanto, a memória costuma apagar rapidamente palavras sem vínculo emocional. Quando lemos uma narrativa envolvente, por outro lado, cada expressão ganha ritmo, intenção e imagem própria. Portanto, ler com atenção ativa multiplica a retenção natural.

Durante os primeiros capítulos de um livro novo, é comum tropeçar em estruturas pouco familiares. Contudo, o sentido geral da cena ajuda a preencher lacunas antes mesmo de consultar um dicionário. Além disso, observar como as frases se conectam revela nuances que nenhuma tradução literal entrega.

> Dominar um idioma significa perceber o fio invisível que costura os pensamentos ao longo do texto.

Apesar de vivermos cercados por mensagens curtas e fragmentadas, reservar um momento silencioso para textos completos fortalece o foco. Em vez de decorar regras soltas, o leitor passa a reconhecer padrões autênticos enquanto avança pelas páginas.

Por isso, combinar leitura fluida com pequenos desafios de preenchimento cria um equilíbrio ideal entre prazer e prática deliberada. Assim, cada parágrafo lido funciona como treino vivo para escrever e falar com clareza.`,
  },
];

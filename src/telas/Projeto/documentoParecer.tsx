// Documento PDF do parecer (especificação, "Documento do parecer"): identificação, porte, portão,
// versão analisada, notas com justificativas, semáforo, condições, indicadores econômicos, analista e data.
// Carregado só quando alguém gera um PDF (a biblioteca é grande).

import { Document, Page, pdf, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { Condicao, Parecer, Projeto, Versao } from '../../dados/projetos';
import { formatarData, formatarDataHora, formatarMoeda, formatarNumero, formatarPercentual } from '../../dominio/formatos';
import { NOME_PORTE } from '../../dominio/porte';
import { DIMENSOES, NOME_DIMENSAO, NOME_SEMAFORO, type Semaforo } from '../../dominio/semaforo';

export interface DadosDocumentoParecer {
  projeto: Projeto;
  parecer: Parecer;
  versao: Versao;
  condicoes: Condicao[];
  geradoEm: string;
}

const NOME_TIPO: Record<Parecer['tipo'], string> = {
  analista: 'Parecer do analista',
  revisor: 'Revisão independente',
  consenso: 'Parecer de consenso',
};

// Cores da identidade (docs/design.md). Fontes padrão do PDF: Times (títulos) e Helvetica (texto).
const COR = {
  tinta: '#1C1F23',
  tinta2: '#5A5F66',
  linha: '#E6E4DE',
  marca: '#0F4C5C',
  detalhe: '#A8834E',
  semaforo: {
    verde: ['#2F7A57', '#E8F3EC'],
    amarelo: ['#7A5810', '#FAF1DC'],
    vermelho: ['#A93E2C', '#F7E6E2'],
  } as Record<Semaforo, [string, string]>,
};

const s = StyleSheet.create({
  pagina: { paddingTop: 48, paddingBottom: 56, paddingHorizontal: 52, fontFamily: 'Helvetica', fontSize: 10, color: COR.tinta, lineHeight: 1.4 },
  marca: { fontFamily: 'Times-Bold', fontSize: 13 },
  submarca: { fontSize: 7, letterSpacing: 1.2, color: COR.tinta2, marginBottom: 18 },
  titulo: { fontFamily: 'Times-Bold', fontSize: 20, marginBottom: 10 },
  fio: { width: 32, height: 2, backgroundColor: COR.detalhe, marginBottom: 14 },
  secao: { marginTop: 14 },
  tituloSecao: { fontFamily: 'Helvetica-Bold', fontSize: 11, marginBottom: 6 },
  grade: { flexDirection: 'row', flexWrap: 'wrap' },
  item: { width: '50%', marginBottom: 6, paddingRight: 8 },
  rotulo: { fontSize: 7, letterSpacing: 0.8, color: COR.tinta2, textTransform: 'uppercase' },
  linhaTabela: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: COR.linha, paddingVertical: 5 },
  cab: { fontSize: 7, letterSpacing: 0.8, color: COR.tinta2, textTransform: 'uppercase' },
  colDim: { width: '22%', paddingRight: 6 },
  colNota: { width: '8%', textAlign: 'right', paddingRight: 10 },
  colJust: { width: '70%' },
  selo: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 3, fontFamily: 'Helvetica-Bold', fontSize: 10 },
  nota: { fontSize: 8, color: COR.tinta2 },
  condicao: { borderWidth: 1, borderColor: COR.linha, borderRadius: 3, padding: 6, marginBottom: 5 },
  rodapeEsq: { position: 'absolute', bottom: 28, left: 52, fontSize: 7, color: COR.tinta2 },
});

function Item({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={s.item}>
      <Text style={s.rotulo}>{rotulo}</Text>
      <Text>{valor || '-'}</Text>
    </View>
  );
}

export function DocumentoParecer({ projeto, parecer, versao, condicoes, geradoEm }: DadosDocumentoParecer) {
  const [corTexto, corFundo] = COR.semaforo[parecer.semaforo];
  const nota = parecer.semaforo === 'vermelho' ? null : parecer.nota_ponderada;
  const pesos = parecer.pesos_usados;
  return (
    <Document title={`Parecer - ${projeto.nome}`} author="GIIP Slim · SPGG" language="pt-BR">
      <Page size="A4" style={s.pagina}>
        <Text style={s.marca}>GIIP Slim</Text>
        <Text style={s.submarca}>BANCO DE PROJETOS</Text>

        <Text style={s.titulo}>{NOME_TIPO[parecer.tipo]} · Portão {parecer.portao}</Text>
        <View style={s.fio} />

        <View style={s.secao}>
          <Text style={s.tituloSecao}>Identificação</Text>
          <View style={s.grade}>
            <Item rotulo="Projeto" valor={projeto.nome} />
            <Item rotulo="Órgão proponente" valor={projeto.orgao} />
            <Item rotulo="Eixo ou setor" valor={projeto.eixo ?? ''} />
            <Item rotulo="Código de origem" valor={projeto.codigo_origem ?? ''} />
            <Item rotulo="Porte" valor={projeto.porte ? `${NOME_PORTE[projeto.porte]} (${formatarMoeda(projeto.valor_estimado)})` : ''} />
            <Item rotulo="Portão" valor={parecer.portao === 1 ? 'Portão 1 · ficha-perfil' : 'Portão 2 · proposta madura'} />
            <Item
              rotulo="Versão analisada"
              valor={`${versao.fase === 'perfil' ? 'Ficha-perfil' : 'Proposta madura'} versão ${versao.numero}, enviada em ${formatarData(versao.enviada_em)}`}
            />
            <Item rotulo="Analista e data" valor={`${parecer.autor} · ${formatarDataHora(parecer.criado_em)}`} />
          </View>
        </View>

        <View style={s.secao}>
          <Text style={s.tituloSecao}>Semáforo</Text>
          <Text style={[s.selo, { color: corTexto, backgroundColor: corFundo }]}>{NOME_SEMAFORO[parecer.semaforo]}</Text>
          <Text style={[s.nota, { marginTop: 4 }]}>
            Nota ponderada: {nota === null ? 'não se aplica (vermelho)' : formatarNumero(nota, 1)}
            {pesos
              ? ` · pesos: ${DIMENSOES.map((d) => `${NOME_DIMENSAO[d]} ${formatarPercentual(pesos[d], 0)}`).join(', ')}`
              : ''}
          </Text>
        </View>

        <View style={s.secao}>
          <Text style={s.tituloSecao}>Notas e justificativas</Text>
          <View style={s.linhaTabela}>
            <Text style={[s.cab, s.colDim]}>Dimensão</Text>
            <Text style={[s.cab, s.colNota]}>Nota</Text>
            <Text style={[s.cab, s.colJust]}>Justificativa</Text>
          </View>
          {DIMENSOES.map((d) => (
            <View key={d} style={s.linhaTabela} wrap={false}>
              <Text style={s.colDim}>
                {NOME_DIMENSAO[d]}
                {parecer.preliminar_fin_ger && (d === 'financeira' || d === 'gerencial') ? ' (preliminar)' : ''}
              </Text>
              <Text style={[s.colNota, { fontFamily: 'Helvetica-Bold' }]}>{parecer[`nota_${d}`]}</Text>
              <Text style={s.colJust}>{parecer[`just_${d}`]}</Text>
            </View>
          ))}
          {parecer.teto_economica != null && parecer.teto_economica < 3 && (
            <Text style={[s.nota, { marginTop: 4 }]}>
              Teto sugerido pelo motor para a nota Econômica: {parecer.teto_economica}
              {parecer.just_acima_teto ? `. Nota acima do teto, justificada: ${parecer.just_acima_teto}` : '.'}
            </Text>
          )}
          <Text style={[s.nota, { marginTop: 4 }]}>
            Régua: 0 sem resposta ou sem evidência · 1 resposta genérica, sem dados · 2 com evidência e lacunas · 3 completa e verificável.
          </Text>
        </View>

        <View style={s.secao}>
          <Text style={s.tituloSecao}>Condições</Text>
          {condicoes.length === 0 ? (
            <Text style={s.nota}>{parecer.semaforo === 'amarelo' ? 'Nenhuma condição ligada a este parecer.' : 'Não se aplica.'}</Text>
          ) : (
            condicoes.map((c) => (
              <View key={c.id} style={s.condicao} wrap={false}>
                <Text>{c.descricao}</Text>
                <Text style={s.nota}>
                  {NOME_DIMENSAO[c.dimensao]} · prazo {formatarData(c.prazo)} · responsável: {c.responsavel}
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={s.secao}>
          <Text style={s.tituloSecao}>Indicadores econômicos</Text>
          <Text style={s.nota}>
            Calculados pelo motor da AvaliaRS a partir da Etapa 3 da plataforma. Custo estimado de investimento:{' '}
            {formatarMoeda(projeto.valor_estimado)}; custeio anual estimado: {formatarMoeda(projeto.custeio_anual_estimado)}.
          </Text>
        </View>

        <Text style={s.rodapeEsq} fixed>
          SPGG · Governo do Estado do Rio Grande do Sul · GIIP Slim versão 1 · gerado em {formatarDataHora(geradoEm)}
        </Text>
      </Page>
    </Document>
  );
}

export async function gerarBlobParecer(dados: DadosDocumentoParecer): Promise<Blob> {
  return pdf(<DocumentoParecer {...dados} />).toBlob();
}

import { useEffect, useRef, useState } from 'react';

const SUPABASE_URL = 'https://qrkowjrlfxypdvlrbnyk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_vNN9Qr0UXO8fn55y9FD7CQ_rwrs_SqV';
const BUCKET_IMAGENS = 'produtos';
const CHAVE_STORAGE_CATEGORIAS = 'brecho_ro_categorias_v1';

// Personalização da marca e foto de fundo
const NOME_LOJA = 'Brechó Online da Rô';
const SUBTITULO_LOJA = 'Peças selecionadas com estilo, preço justo e pedido rápido no WhatsApp';
const IMAGEM_FUNDO_SITE =
  'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1600&q=80';

// Abas iniciais da vitrine
const CATEGORIAS_INICIAIS = [
  'Calças',
  'Sapatos',
  'Acessórios',
  'Camisetas',
  'Saias',
  'Outros'
];

const urlLimpa = SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1\/?$/, '');
const ENDPOINT_PRODUTOS = `${urlLimpa}/rest/v1/produtos`;

// Substitua pelo número real da Rô: 55 (Brasil) + DDD + número (somente dígitos)
const TELEFONE_VENDEDOR = '5564999999999';

// Credenciais do painel do vendedor
const USUARIO_VENDEDOR = 'vendedor';
const SENHA_VENDEDOR = '1234';

const headersSupabase = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json'
};

const TEMA = {
  fundoBase: '#120e10',
  card: 'rgba(26, 20, 23, 0.90)',
  cardInterno: '#140f12',
  borda: 'rgba(217, 160, 102, 0.24)',
  bordaForte: 'rgba(217, 160, 102, 0.55)',
  textoPrincipal: '#fdf8f5',
  textoSecundario: '#d6c7be',
  destaqueDourado: '#e0a96d',
  destaqueTextoBotao: '#1a110b',
  badgeFundo: 'rgba(224, 169, 109, 0.16)',
  whatsapp: '#16a34a',
  perigoFundo: 'rgba(153, 27, 27, 0.28)',
  perigoBorda: 'rgba(248, 113, 113, 0.55)',
  perigoTexto: '#fca5a5'
};

const formatarMoeda = (valor) =>
  Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const carregarCategoriasSalvas = () => {
  try {
    const bruto = localStorage.getItem(CHAVE_STORAGE_CATEGORIAS);
    if (!bruto) return CATEGORIAS_INICIAIS;
    const parsed = JSON.parse(bruto);
    if (!Array.isArray(parsed) || parsed.length === 0) return CATEGORIAS_INICIAIS;
    return parsed.filter(Boolean);
  } catch {
    return CATEGORIAS_INICIAIS;
  }
};

export default function App() {
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState(carregarCategoriasSalvas);
  const [novaCategoria, setNovaCategoria] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erroApi, setErroApi] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [excluindoId, setExcluindoId] = useState(null);
  const [carrinho, setCarrinho] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState('Todas');

  // Estados do acesso e formulário do vendedor
  const [modoVendedor, setModoVendedor] = useState(false);
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [usuarioInput, setUsuarioInput] = useState('');
  const [senhaInput, setSenhaInput] = useState('');
  const [erroLogin, setErroLogin] = useState('');

  // Estados de cadastro e edição (PATCH)
  const [editandoId, setEditandoId] = useState(null);
  const [nomeProduto, setNomeProduto] = useState('');
  const [categoriaProduto, setCategoriaProduto] = useState(
    carregarCategoriasSalvas()[0] || 'Calças'
  );
  const [precoProduto, setPrecoProduto] = useState('');
  const [imagemUrlProduto, setImagemUrlProduto] = useState('');
  const [arquivoImagem, setArquivoImagem] = useState(null);
  const [disponivelProduto, setDisponivelProduto] = useState(true);

  const inputArquivoRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_STORAGE_CATEGORIAS, JSON.stringify(categorias));
    } catch {
      // Ignora erro de armazenamento local caso indisponível
    }
  }, [categorias]);

  useEffect(() => {
    async function carregarProdutos() {
      try {
        setCarregando(true);
        setErroApi('');
        const resposta = await fetch(
          `${ENDPOINT_PRODUTOS}?select=*&disponivel=eq.true&order=id.asc`,
          { headers: headersSupabase }
        );
        const corpo = await resposta.json().catch(() => null);
        if (!resposta.ok) {
          const detalhe = corpo?.message || corpo?.error || `HTTP ${resposta.status}`;
          throw new Error(detalhe);
        }

        const lista = Array.isArray(corpo) ? corpo : [];
        setProdutos(lista);

        setCategorias((atuais) => {
          const mescladas = [...atuais];
          for (const prod of lista) {
            const cat = (prod.categoria || '').trim();
            if (cat && !mescladas.some((item) => item.toLowerCase() === cat.toLowerCase())) {
              mescladas.push(cat);
            }
          }
          return mescladas;
        });
      } catch (erro) {
        setErroApi(`Não foi possível carregar os produtos: ${erro.message}`);
        console.error(erro);
      } finally {
        setCarregando(false);
      }
    }

    carregarProdutos();
  }, []);

  const adicionarCategoria = (e) => {
    e.preventDefault();
    const limpa = novaCategoria.trim();
    if (!limpa) return;

    const jaExiste = categorias.some((c) => c.toLowerCase() === limpa.toLowerCase());
    if (jaExiste) {
      setErroApi('Essa categoria já existe.');
      return;
    }

    setErroApi('');
    const atualizadas = [...categorias, limpa];
    setCategorias(atualizadas);
    setCategoriaProduto(limpa);
    setNovaCategoria('');
  };

  const excluirCategoria = async () => {
    const alvo = categoriaProduto;
    if (!alvo) return;
    if (categorias.length <= 1) {
      setErroApi('Mantenha pelo menos uma categoria cadastrada.');
      return;
    }

    const confirmar = window.confirm(
      `Excluir a categoria "${alvo}"? Peças nessa categoria serão movidas para "Outros".`
    );
    if (!confirmar) return;

    try {
      setSalvando(true);
      setErroApi('');

      const destino = categorias.find(
        (c) => c.toLowerCase() === 'outros' && c.toLowerCase() !== alvo.toLowerCase()
      ) || 'Outros';

      const pecasAfetadas = produtos.filter(
        (p) => (p.categoria || '').trim().toLowerCase() === alvo.toLowerCase()
      );

      if (pecasAfetadas.length > 0) {
        const respostaUpdate = await fetch(
          `${ENDPOINT_PRODUTOS}?categoria=eq.${encodeURIComponent(alvo)}`,
          {
            method: 'PATCH',
            headers: {
              ...headersSupabase,
              Prefer: 'return=minimal'
            },
            body: JSON.stringify({ categoria: destino })
          }
        );

        if (!respostaUpdate.ok) {
          const corpo = await respostaUpdate.json().catch(() => null);
          const detalhe = corpo?.message || corpo?.error || `HTTP ${respostaUpdate.status}`;
          throw new Error(`Falha ao mover peças da categoria: ${detalhe}`);
        }

        setProdutos((atual) =>
          atual.map((p) =>
            (p.categoria || '').trim().toLowerCase() === alvo.toLowerCase()
              ? { ...p, categoria: destino }
              : p
          )
        );
      }

      const restantes = categorias.filter(
        (c) => c.toLowerCase() !== alvo.toLowerCase()
      );
      const listaFinal = restantes.some((c) => c.toLowerCase() === destino.toLowerCase())
        ? restantes
        : [...restantes, destino];

      setCategorias(listaFinal);
      setCategoriaProduto(listaFinal[0] || 'Outros');
      if (abaAtiva.toLowerCase() === alvo.toLowerCase()) {
        setAbaAtiva('Todas');
      }
    } catch (erro) {
      setErroApi(`Erro ao excluir categoria: ${erro.message}`);
      console.error(erro);
    } finally {
      setSalvando(false);
    }
  };

  const limparFormulario = () => {
    setEditandoId(null);
    setNomeProduto('');
    setCategoriaProduto(categorias[0] || 'Calças');
    setPrecoProduto('');
    setImagemUrlProduto('');
    setArquivoImagem(null);
    setDisponivelProduto(true);
    if (inputArquivoRef.current) {
      inputArquivoRef.current.value = '';
    }
  };

  const iniciarEdicao = (produto) => {
    const catProduto = produto.categoria || categorias[0] || 'Outros';
    if (!categorias.some((c) => c.toLowerCase() === catProduto.toLowerCase())) {
      setCategorias((atual) => [...atual, catProduto]);
    }
    setEditandoId(produto.id);
    setNomeProduto(produto.nome || '');
    setCategoriaProduto(catProduto);
    setPrecoProduto(String(produto.preco ?? ''));
    setImagemUrlProduto(produto.imagem_url || '');
    setArquivoImagem(null);
    setDisponivelProduto(produto.disponivel !== false);
    if (inputArquivoRef.current) {
      inputArquivoRef.current.value = '';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const fazerLogin = (e) => {
    e.preventDefault();
    if (usuarioInput.trim() === USUARIO_VENDEDOR && senhaInput === SENHA_VENDEDOR) {
      setModoVendedor(true);
      setMostrarLogin(false);
      setUsuarioInput('');
      setSenhaInput('');
      setErroLogin('');
    } else {
      setErroLogin('Usuário ou senha inválidos.');
    }
  };

  const sairModoVendedor = () => {
    setModoVendedor(false);
    setMostrarLogin(false);
    limparFormulario();
  };

  const resolverImagemProduto = async () => {
    if (arquivoImagem) {
      const extensao = arquivoImagem.name.split('.').pop()?.toLowerCase() || 'jpg';
      const nomeArquivo = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensao}`;
      const caminhoUpload = `${urlLimpa}/storage/v1/object/${BUCKET_IMAGENS}/${nomeArquivo}`;

      const respostaUpload = await fetch(caminhoUpload, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': arquivoImagem.type || 'application/octet-stream',
          'x-upsert': 'true'
        },
        body: arquivoImagem
      });

      if (!respostaUpload.ok) {
        const erroTexto = await respostaUpload.text().catch(() => '');
        throw new Error(`Falha no upload da imagem: ${erroTexto || respostaUpload.status}`);
      }

      return `${urlLimpa}/storage/v1/object/public/${BUCKET_IMAGENS}/${nomeArquivo}`;
    }

    return imagemUrlProduto.trim() || null;
  };

  const salvarProduto = async (e) => {
    e.preventDefault();
    const precoNumerico = Number(String(precoProduto).replace(',', '.'));

    if (!nomeProduto.trim() || Number.isNaN(precoNumerico) || precoNumerico <= 0) {
      setErroApi('Preencha o nome e um preço maior que zero.');
      return;
    }

    try {
      setSalvando(true);
      setErroApi('');

      const imagemFinal = await resolverImagemProduto();
      const categoriaFinal = categoriaProduto.trim() || categorias[0] || 'Outros';

      const payload = {
        nome: nomeProduto.trim(),
        categoria: categoriaFinal,
        preco: precoNumerico,
        imagem_url: imagemFinal,
        disponivel: Boolean(disponivelProduto)
      };

      const emEdicao = editandoId !== null;
      const urlRequisicao = emEdicao
        ? `${ENDPOINT_PRODUTOS}?id=eq.${editandoId}`
        : ENDPOINT_PRODUTOS;
      const metodoHttp = emEdicao ? 'PATCH' : 'POST';

      const resposta = await fetch(urlRequisicao, {
        method: metodoHttp,
        headers: {
          ...headersSupabase,
          Prefer: 'return=representation'
        },
        body: JSON.stringify(payload)
      });

      const corpo = await resposta.json().catch(() => null);

      if (!resposta.ok) {
        const detalhe = corpo?.message || corpo?.error || `HTTP ${resposta.status}`;
        throw new Error(detalhe);
      }

      const [produtoSalvo] = Array.isArray(corpo) ? corpo : [corpo];

      if (emEdicao) {
        setProdutos((atual) => {
          const semAntigo = atual.filter((item) => item.id !== editandoId);
          return produtoSalvo?.disponivel === false
            ? semAntigo
            : [...semAntigo, produtoSalvo].sort((a, b) => Number(a.id) - Number(b.id));
        });
        setCarrinho((atual) =>
          produtoSalvo?.disponivel === false
            ? atual.filter((item) => item.id !== editandoId)
            : atual.map((item) =>
                item.id === editandoId ? { ...item, ...produtoSalvo } : item
              )
        );
      } else if (produtoSalvo && produtoSalvo.disponivel !== false) {
        setProdutos((atual) => [...atual, produtoSalvo]);
      }

      limparFormulario();
    } catch (erro) {
      setErroApi(`Erro ao salvar na nuvem: ${erro.message}`);
      console.error(erro);
    } finally {
      setSalvando(false);
    }
  };

  const excluirProduto = async (produto) => {
    const confirmar = window.confirm(`Deseja realmente excluir a peça "${produto.nome}"?`);
    if (!confirmar) return;

    try {
      setExcluindoId(produto.id);
      setErroApi('');

      const resposta = await fetch(`${ENDPOINT_PRODUTOS}?id=eq.${produto.id}`, {
        method: 'DELETE',
        headers: {
          ...headersSupabase,
          Prefer: 'return=minimal'
        }
      });

      if (!resposta.ok) {
        const corpo = await resposta.json().catch(() => null);
        const detalhe = corpo?.message || corpo?.error || `HTTP ${resposta.status}`;
        throw new Error(detalhe);
      }

      setProdutos((atual) => atual.filter((item) => item.id !== produto.id));
      setCarrinho((atual) => atual.filter((item) => item.id !== produto.id));

      if (editandoId === produto.id) {
        limparFormulario();
      }
    } catch (erro) {
      setErroApi(`Erro ao excluir peça: ${erro.message}`);
      console.error(erro);
    } finally {
      setExcluindoId(null);
    }
  };

  const adicionarAoCarrinho = (produto) => {
    setCarrinho((atual) => {
      const existente = atual.find((item) => item.id === produto.id);
      if (existente) {
        return atual.map((item) =>
          item.id === produto.id ? { ...item, qtd: item.qtd + 1 } : item
        );
      }
      return [...atual, { ...produto, qtd: 1 }];
    });
  };

  const alterarQuantidade = (id, delta) => {
    setCarrinho((atual) =>
      atual
        .map((item) =>
          item.id === id ? { ...item, qtd: item.qtd + delta } : item
        )
        .filter((item) => item.qtd > 0)
    );
  };

  const abasVitrine = ['Todas', ...categorias];

  const produtosFiltrados =
    abaAtiva === 'Todas'
      ? produtos
      : produtos.filter(
          (p) => (p.categoria || '').trim().toLowerCase() === abaAtiva.toLowerCase()
        );

  const totalItens = carrinho.reduce((soma, item) => soma + item.qtd, 0);
  const totalValor = carrinho.reduce(
    (soma, item) => soma + Number(item.preco) * item.qtd,
    0
  );

  const gerarLinkWhatsApp = () => {
    const linhasItens = carrinho
      .map(
        (item) =>
          `• ${item.qtd}x ${item.nome} (${formatarMoeda(Number(item.preco) * item.qtd)})`
      )
      .join('\n');

    const mensagem = [
      `Olá! Tenho interesse nestas peças do *${NOME_LOJA}*:`,
      '',
      linhasItens,
      '',
      `Total: ${formatarMoeda(totalValor)}`
    ].join('\n');

    return `https://wa.me/${TELEFONE_VENDEDOR}?text=${encodeURIComponent(mensagem)}`;
  };

  const estiloInput = {
    padding: '0.7rem 0.9rem',
    borderRadius: '10px',
    border: `1px solid ${TEMA.borda}`,
    backgroundColor: TEMA.cardInterno,
    color: TEMA.textoPrincipal,
    outline: 'none'
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: TEMA.fundoBase,
        backgroundImage: `linear-gradient(180deg, rgba(16, 11, 13, 0.82) 0%, rgba(18, 14, 16, 0.93) 45%, rgba(14, 10, 12, 0.97) 100%), url("${IMAGEM_FUNDO_SITE}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
        color: TEMA.textoPrincipal,
        padding: '2.25rem 1.25rem 3.5rem',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif"
      }}
    >
      <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
        <header
          style={{
            backgroundColor: TEMA.card,
            backdropFilter: 'blur(10px)',
            border: `1px solid ${TEMA.borda}`,
            borderRadius: '18px',
            padding: '1.5rem 1.75rem',
            marginBottom: '1.5rem',
            boxShadow: '0 14px 35px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1.1rem'
          }}
        >
          <div>
            <span
              style={{
                display: 'inline-block',
                fontSize: '0.72rem',
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                fontWeight: 700,
                color: TEMA.destaqueDourado,
                marginBottom: '0.35rem'
              }}
            >
              Moda Circular & Garimpos Exclusivos
            </span>
            <h1
              style={{
                margin: 0,
                fontSize: '1.95rem',
                fontFamily: "Georgia, 'Times New Roman', serif",
                letterSpacing: '0.01em',
                color: TEMA.textoPrincipal
              }}
            >
              {NOME_LOJA}
            </h1>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.92rem', color: TEMA.textoSecundario }}>
              {SUBTITULO_LOJA}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div
              style={{
                backgroundColor: TEMA.cardInterno,
                border: `1px solid ${TEMA.borda}`,
                borderRadius: '12px',
                padding: '0.6rem 1rem',
                fontSize: '0.9rem'
              }}
            >
              Sacola: <strong>{totalItens}</strong> ·{' '}
              <strong style={{ color: TEMA.destaqueDourado }}>{formatarMoeda(totalValor)}</strong>
            </div>

            {modoVendedor ? (
              <button
                onClick={sairModoVendedor}
                style={{
                  padding: '0.6rem 1rem',
                  borderRadius: '10px',
                  border: `1px solid ${TEMA.bordaForte}`,
                  backgroundColor: TEMA.cardInterno,
                  color: TEMA.destaqueDourado,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Sair do painel
              </button>
            ) : (
              <button
                onClick={() => {
                  setMostrarLogin((atual) => !atual);
                  setErroLogin('');
                }}
                style={{
                  padding: '0.6rem 1rem',
                  borderRadius: '10px',
                  border: `1px solid ${TEMA.bordaForte}`,
                  backgroundColor: TEMA.cardInterno,
                  color: TEMA.destaqueDourado,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Área da Rô
              </button>
            )}
          </div>
        </header>

        {/* Abas de categorias de produtos */}
        <nav
          aria-label="Categorias de produtos"
          role="tablist"
          style={{
            display: 'flex',
            gap: '0.5rem',
            flexWrap: 'wrap',
            marginBottom: '1.5rem',
            padding: '0.55rem',
            borderRadius: '16px',
            backgroundColor: TEMA.card,
            backdropFilter: 'blur(10px)',
            border: `1px solid ${TEMA.borda}`
          }}
        >
          {abasVitrine.map((aba) => {
            const ativa = abaAtiva === aba;
            return (
              <button
                key={aba}
                type="button"
                role="tab"
                aria-selected={ativa}
                onClick={() => setAbaAtiva(aba)}
                style={{
                  padding: '0.52rem 1rem',
                  borderRadius: '11px',
                  border: `1px solid ${ativa ? TEMA.destaqueDourado : 'transparent'}`,
                  backgroundColor: ativa ? TEMA.destaqueDourado : TEMA.cardInterno,
                  color: ativa ? TEMA.destaqueTextoBotao : TEMA.textoSecundario,
                  fontWeight: ativa ? 700 : 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {aba}
              </button>
            );
          })}
        </nav>

        {erroApi && (
          <div
            style={{
              backgroundColor: 'rgba(153, 27, 27, 0.35)',
              border: '1px solid #b91c1c',
              color: '#fecaca',
              padding: '0.85rem 1rem',
              borderRadius: '12px',
              marginBottom: '1.75rem',
              fontSize: '0.9rem'
            }}
          >
            {erroApi}
          </div>
        )}

        {!modoVendedor && mostrarLogin && (
          <form
            onSubmit={fazerLogin}
            style={{
              backgroundColor: TEMA.card,
              backdropFilter: 'blur(10px)',
              border: `1px solid ${TEMA.bordaForte}`,
              borderRadius: '16px',
              padding: '1.5rem',
              marginBottom: '2rem',
              maxWidth: '400px',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem'
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: TEMA.textoPrincipal }}>
              Acesso Administrativo
            </h2>

            <input
              type="text"
              value={usuarioInput}
              onChange={(e) => setUsuarioInput(e.target.value)}
              placeholder="Usuário"
              style={estiloInput}
            />

            <input
              type="password"
              value={senhaInput}
              onChange={(e) => setSenhaInput(e.target.value)}
              placeholder="Senha"
              style={estiloInput}
            />

            {erroLogin && (
              <span style={{ color: '#fca5a5', fontSize: '0.875rem' }}>{erroLogin}</span>
            )}

            <button
              type="submit"
              style={{
                padding: '0.7rem 1.1rem',
                borderRadius: '10px',
                border: 'none',
                backgroundColor: TEMA.destaqueDourado,
                color: TEMA.destaqueTextoBotao,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Entrar no painel
            </button>
          </form>
        )}

        {modoVendedor && (
          <section
            style={{
              backgroundColor: TEMA.card,
              backdropFilter: 'blur(10px)',
              border: `1px solid ${TEMA.bordaForte}`,
              borderRadius: '16px',
              padding: '1.5rem',
              marginBottom: '2rem',
              boxShadow: '0 12px 30px rgba(0, 0, 0, 0.35)'
            }}
          >
            <h2 style={{ margin: '0 0 0.9rem', fontSize: '1.15rem', color: TEMA.destaqueDourado }}>
              Gerenciar Categorias
            </h2>

            {/* Adicionar e excluir categorias */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.75rem',
                alignItems: 'center',
                marginBottom: '1.5rem',
                paddingBottom: '1.25rem',
                borderBottom: `1px solid ${TEMA.borda}`
              }}
            >
              <form
                onSubmit={adicionarCategoria}
                style={{ display: 'flex', gap: '0.6rem', flex: 2, minWidth: '240px', flexWrap: 'wrap' }}
              >
                <input
                  type="text"
                  value={novaCategoria}
                  onChange={(e) => setNovaCategoria(e.target.value)}
                  placeholder="Nova categoria (ex: Jaquetas)"
                  style={{ ...estiloInput, flex: 1, minWidth: '170px' }}
                />
                <button
                  type="submit"
                  disabled={salvando}
                  style={{
                    padding: '0.65rem 1.1rem',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: TEMA.destaqueDourado,
                    color: TEMA.destaqueTextoBotao,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Adicionar categoria
                </button>
              </form>

              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <select
                  value={categoriaProduto}
                  onChange={(e) => setCategoriaProduto(e.target.value)}
                  aria-label="Selecionar categoria para excluir"
                  style={{ ...estiloInput, minWidth: '150px', cursor: 'pointer' }}
                >
                  {categorias.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={excluirCategoria}
                  disabled={salvando}
                  style={{
                    padding: '0.65rem 1rem',
                    borderRadius: '10px',
                    border: `1px solid ${TEMA.perigoBorda}`,
                    backgroundColor: TEMA.perigoFundo,
                    color: TEMA.perigoTexto,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Excluir categoria
                </button>
              </div>
            </div>

            <h2 style={{ margin: '0 0 0.9rem', fontSize: '1.15rem', color: TEMA.destaqueDourado }}>
              {editandoId !== null ? `Atualizar Peça #${editandoId}` : 'Cadastrar Nova Peça'}
            </h2>

            <form
              onSubmit={salvarProduto}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem'
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <input
                  type="text"
                  value={nomeProduto}
                  onChange={(e) => setNomeProduto(e.target.value)}
                  placeholder="Nome da peça (ex: Calça Jeans Mom)"
                  style={{ ...estiloInput, flex: 2, minWidth: '190px' }}
                />

                <select
                  value={categoriaProduto}
                  onChange={(e) => setCategoriaProduto(e.target.value)}
                  aria-label="Categoria da peça"
                  style={{ ...estiloInput, flex: 1, minWidth: '175px', cursor: 'pointer' }}
                >
                  {categorias.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={precoProduto}
                  onChange={(e) => setPrecoProduto(e.target.value)}
                  placeholder="Preço (ex: 59.90)"
                  style={{ ...estiloInput, width: '150px' }}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                <input
                  type="url"
                  value={imagemUrlProduto}
                  onChange={(e) => setImagemUrlProduto(e.target.value)}
                  placeholder="Opção 1: URL da foto (https://...)"
                  style={{ ...estiloInput, flex: 2, minWidth: '210px' }}
                />

                <input
                  ref={inputArquivoRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => setArquivoImagem(e.target.files?.[0] || null)}
                  style={{
                    ...estiloInput,
                    flex: 1,
                    minWidth: '190px',
                    padding: '0.52rem 0.75rem',
                    color: TEMA.textoSecundario
                  }}
                />
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                  marginTop: '0.25rem'
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    fontSize: '0.9rem',
                    color: TEMA.textoSecundario,
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={disponivelProduto}
                    onChange={(e) => setDisponivelProduto(e.target.checked)}
                  />
                  Peça disponível na vitrine
                </label>

                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  {editandoId !== null && (
                    <button
                      type="button"
                      onClick={limparFormulario}
                      disabled={salvando}
                      style={{
                        padding: '0.65rem 1rem',
                        borderRadius: '10px',
                        border: `1px solid ${TEMA.borda}`,
                        backgroundColor: TEMA.cardInterno,
                        color: TEMA.textoSecundario,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Cancelar edição
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={salvando}
                    style={{
                      padding: '0.65rem 1.25rem',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: TEMA.destaqueDourado,
                      color: TEMA.destaqueTextoBotao,
                      fontWeight: 700,
                      cursor: salvando ? 'wait' : 'pointer',
                      opacity: salvando ? 0.75 : 1
                    }}
                  >
                    {salvando
                      ? 'Salvando...'
                      : editandoId !== null
                        ? 'Salvar alterações'
                        : 'Adicionar peça'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {carregando ? (
          <p style={{ color: TEMA.textoSecundario, marginBottom: '2.5rem' }}>
            Carregando peças do brechó...
          </p>
        ) : produtosFiltrados.length === 0 ? (
          <div
            style={{
              backgroundColor: TEMA.card,
              backdropFilter: 'blur(8px)',
              border: `1px solid ${TEMA.borda}`,
              borderRadius: '16px',
              padding: '1.5rem',
              marginBottom: '2.5rem',
              color: TEMA.textoSecundario
            }}
          >
            Nenhuma peça disponível na aba <strong>{abaAtiva}</strong> no momento.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))',
              gap: '1.35rem',
              marginBottom: '2.5rem'
            }}
          >
            {produtosFiltrados.map((produto) => (
              <article
                key={produto.id}
                style={{
                  backgroundColor: TEMA.card,
                  backdropFilter: 'blur(8px)',
                  border: `1px solid ${TEMA.borda}`,
                  borderRadius: '16px',
                  padding: '1.15rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1.1rem',
                  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.35)'
                }}
              >
                <div>
                  {produto.imagem_url && (
                    <img
                      src={produto.imagem_url}
                      alt={produto.nome}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      style={{
                        width: '100%',
                        height: '190px',
                        objectFit: 'cover',
                        borderRadius: '12px',
                        border: `1px solid ${TEMA.borda}`,
                        marginBottom: '0.85rem',
                        backgroundColor: TEMA.cardInterno
                      }}
                    />
                  )}

                  <span
                    style={{
                      display: 'inline-block',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      padding: '0.25rem 0.65rem',
                      borderRadius: '999px',
                      backgroundColor: TEMA.badgeFundo,
                      color: TEMA.destaqueDourado
                    }}
                  >
                    {produto.categoria}
                  </span>

                  <h2
                    style={{
                      margin: '0.7rem 0 0.4rem',
                      fontSize: '1.08rem',
                      color: TEMA.textoPrincipal
                    }}
                  >
                    {produto.nome}
                  </h2>

                  <div
                    style={{
                      fontSize: '1.2rem',
                      fontWeight: 700,
                      color: TEMA.destaqueDourado
                    }}
                  >
                    {formatarMoeda(produto.preco)}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <button
                    onClick={() => adicionarAoCarrinho(produto)}
                    style={{
                      padding: '0.7rem 1rem',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: TEMA.destaqueDourado,
                      color: TEMA.destaqueTextoBotao,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Adicionar à sacola
                  </button>

                  {modoVendedor && (
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="button"
                        onClick={() => iniciarEdicao(produto)}
                        style={{
                          flex: 1,
                          padding: '0.55rem 0.75rem',
                          borderRadius: '10px',
                          border: `1px solid ${TEMA.bordaForte}`,
                          backgroundColor: TEMA.cardInterno,
                          color: TEMA.destaqueDourado,
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        Editar peça
                      </button>

                      <button
                        type="button"
                        onClick={() => excluirProduto(produto)}
                        disabled={excluindoId === produto.id}
                        style={{
                          flex: 1,
                          padding: '0.55rem 0.75rem',
                          borderRadius: '10px',
                          border: `1px solid ${TEMA.perigoBorda}`,
                          backgroundColor: TEMA.perigoFundo,
                          color: TEMA.perigoTexto,
                          fontWeight: 600,
                          cursor: excluindoId === produto.id ? 'wait' : 'pointer'
                        }}
                      >
                        {excluindoId === produto.id ? 'Excluindo...' : 'Excluir peça'}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        <section
          style={{
            backgroundColor: TEMA.card,
            backdropFilter: 'blur(10px)',
            border: `1px solid ${TEMA.borda}`,
            borderRadius: '18px',
            padding: '1.5rem 1.75rem',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.35)'
          }}
        >
          <h2 style={{ margin: '0 0 1rem', fontSize: '1.22rem', color: TEMA.textoPrincipal }}>
            Sua Sacola
          </h2>

          {carrinho.length === 0 ? (
            <p style={{ color: TEMA.textoSecundario, margin: 0, fontSize: '0.925rem' }}>
              Sua sacola está vazia no momento. Escolha uma peça exclusiva acima.
            </p>
          ) : (
            <>
              {carrinho.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.85rem 0',
                    borderBottom: `1px solid ${TEMA.borda}`,
                    gap: '1rem',
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: TEMA.textoPrincipal }}>{item.nome}</div>
                    <div style={{ fontSize: '0.85rem', color: TEMA.textoSecundario }}>
                      {formatarMoeda(item.preco)} cada · Subtotal:{' '}
                      {formatarMoeda(Number(item.preco) * item.qtd)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <button
                      onClick={() => alterarQuantidade(item.id, -1)}
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '8px',
                        border: `1px solid ${TEMA.borda}`,
                        backgroundColor: TEMA.cardInterno,
                        color: TEMA.textoPrincipal,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      -
                    </button>
                    <span style={{ minWidth: '20px', textAlign: 'center', fontWeight: 600 }}>
                      {item.qtd}
                    </span>
                    <button
                      onClick={() => alterarQuantidade(item.id, 1)}
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '8px',
                        border: `1px solid ${TEMA.borda}`,
                        backgroundColor: TEMA.cardInterno,
                        color: TEMA.textoPrincipal,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '1.25rem',
                  fontSize: '1.22rem',
                  color: TEMA.textoPrincipal
                }}
              >
                <span>Total do pedido</span>
                <strong style={{ color: TEMA.destaqueDourado }}>{formatarMoeda(totalValor)}</strong>
              </div>

              <a
                href={gerarLinkWhatsApp()}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'block',
                  textAlign: 'center',
                  marginTop: '1.25rem',
                  padding: '0.9rem 1rem',
                  borderRadius: '12px',
                  backgroundColor: TEMA.whatsapp,
                  color: '#ffffff',
                  textDecoration: 'none',
                  fontWeight: 700,
                  fontSize: '0.96rem'
                }}
              >
                Finalizar pedido no WhatsApp
              </a>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
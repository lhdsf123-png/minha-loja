import { useEffect, useRef, useState } from 'react';

const SUPABASE_URL = 'https://qrkowjrlfxypdvlrbnyk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_vNN9Qr0UXO8fn55y9FD7CQ_rwrs_SqV';
const BUCKET_IMAGENS = 'produtos';

const urlLimpa = SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1\/?$/, '');
const ENDPOINT_PRODUTOS = `${urlLimpa}/rest/v1/produtos`;

// Substitua pelo número real do vendedor: 55 (Brasil) + DDD + número (somente dígitos)
const TELEFONE_VENDEDOR = '5564993302005';

// Credenciais de exemplo para o modo vendedor no front-end
const USUARIO_VENDEDOR = 'vendedor';
const SENHA_VENDEDOR = '1234';

const headersSupabase = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json'
};

const formatarMoeda = (valor) =>
  Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function App() {
  const [produtos, setProdutos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erroApi, setErroApi] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [carrinho, setCarrinho] = useState([]);

  // Estados do acesso e formulário do vendedor
  const [modoVendedor, setModoVendedor] = useState(false);
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [usuarioInput, setUsuarioInput] = useState('');
  const [senhaInput, setSenhaInput] = useState('');
  const [erroLogin, setErroLogin] = useState('');

  // Estados de cadastro e edição (PATCH)
  const [editandoId, setEditandoId] = useState(null);
  const [nomeProduto, setNomeProduto] = useState('');
  const [categoriaProduto, setCategoriaProduto] = useState('Roupas');
  const [precoProduto, setPrecoProduto] = useState('');
  const [imagemUrlProduto, setImagemUrlProduto] = useState('');
  const [arquivoImagem, setArquivoImagem] = useState(null);
  const [disponivelProduto, setDisponivelProduto] = useState(true);

  const inputArquivoRef = useRef(null);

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
        setProdutos(Array.isArray(corpo) ? corpo : []);
      } catch (erro) {
        setErroApi(`Não foi possível carregar os produtos: ${erro.message}`);
        console.error(erro);
      } finally {
        setCarregando(false);
      }
    }

    carregarProdutos();
  }, []);

  const limparFormulario = () => {
    setEditandoId(null);
    setNomeProduto('');
    setCategoriaProduto('Roupas');
    setPrecoProduto('');
    setImagemUrlProduto('');
    setArquivoImagem(null);
    setDisponivelProduto(true);
    if (inputArquivoRef.current) {
      inputArquivoRef.current.value = '';
    }
  };

  const iniciarEdicao = (produto) => {
    setEditandoId(produto.id);
    setNomeProduto(produto.nome || '');
    setCategoriaProduto(produto.categoria || 'Geral');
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

      const payload = {
        nome: nomeProduto.trim(),
        categoria: categoriaProduto.trim() || 'Geral',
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
      'Olá! Gostaria de finalizar meu pedido:',
      '',
      linhasItens,
      '',
      `Total: ${formatarMoeda(totalValor)}`
    ].join('\n');

    return `https://wa.me/${TELEFONE_VENDEDOR}?text=${encodeURIComponent(mensagem)}`;
  };

  return (
    <div
      style={{
        backgroundColor: '#0b0d12',
        color: '#e5e7eb',
        minHeight: '100vh',
        padding: '2.5rem 1.25rem',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif"
      }}
    >
      <div style={{ maxWidth: '1040px', margin: '0 auto' }}>
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            paddingBottom: '1.5rem',
            borderBottom: '1px solid #1e2533',
            marginBottom: '2rem'
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '1.75rem', color: '#f9fafb' }}>
              Vitrine Digital
            </h1>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: '#9ca3af' }}>
              Catálogo sincronizado na nuvem com fechamento via WhatsApp
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div
              style={{
                backgroundColor: '#12161f',
                border: '1px solid #1e2533',
                borderRadius: '10px',
                padding: '0.55rem 0.9rem',
                fontSize: '0.9rem'
              }}
            >
              Carrinho: <strong>{totalItens}</strong> ·{' '}
              <strong style={{ color: '#60a5fa' }}>{formatarMoeda(totalValor)}</strong>
            </div>

            {modoVendedor ? (
              <button
                onClick={sairModoVendedor}
                style={{
                  padding: '0.55rem 0.95rem',
                  borderRadius: '8px',
                  border: '1px solid #263042',
                  backgroundColor: '#12161f',
                  color: '#93c5fd',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Sair do vendedor
              </button>
            ) : (
              <button
                onClick={() => {
                  setMostrarLogin((atual) => !atual);
                  setErroLogin('');
                }}
                style={{
                  padding: '0.55rem 0.95rem',
                  borderRadius: '8px',
                  border: '1px solid #263042',
                  backgroundColor: '#12161f',
                  color: '#93c5fd',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Área do vendedor
              </button>
            )}
          </div>
        </header>

        {erroApi && (
          <div
            style={{
              backgroundColor: 'rgba(153, 27, 27, 0.25)',
              border: '1px solid #991b1b',
              color: '#fca5a5',
              padding: '0.85rem 1rem',
              borderRadius: '10px',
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
              backgroundColor: '#12161f',
              border: '1px solid #1e2533',
              borderRadius: '14px',
              padding: '1.5rem',
              marginBottom: '2rem',
              maxWidth: '400px',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem'
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: '#f9fafb' }}>
              Acesso do Vendedor
            </h2>

            <input
              type="text"
              value={usuarioInput}
              onChange={(e) => setUsuarioInput(e.target.value)}
              placeholder="Usuário"
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #263042',
                backgroundColor: '#0b0d12',
                color: '#f9fafb'
              }}
            />

            <input
              type="password"
              value={senhaInput}
              onChange={(e) => setSenhaInput(e.target.value)}
              placeholder="Senha"
              style={{
                padding: '0.65rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid #263042',
                backgroundColor: '#0b0d12',
                color: '#f9fafb'
              }}
            />

            {erroLogin && (
              <span style={{ color: '#f87171', fontSize: '0.875rem' }}>{erroLogin}</span>
            )}

            <button
              type="submit"
              style={{
                padding: '0.65rem 1.1rem',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#3b82f6',
                color: '#fff',
                fontWeight: 600,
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
              backgroundColor: '#12161f',
              border: '1px solid rgba(59, 130, 246, 0.45)',
              borderRadius: '14px',
              padding: '1.5rem',
              marginBottom: '2rem'
            }}
          >
            <h2 style={{ margin: '0 0 0.85rem', fontSize: '1.15rem', color: '#f9fafb' }}>
              {editandoId !== null ? `Atualizar Produto #${editandoId}` : 'Cadastrar Novo Produto'}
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
                  placeholder="Nome do produto"
                  style={{
                    flex: 2,
                    minWidth: '180px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #263042',
                    backgroundColor: '#0b0d12',
                    color: '#f9fafb'
                  }}
                />

                <input
                  type="text"
                  value={categoriaProduto}
                  onChange={(e) => setCategoriaProduto(e.target.value)}
                  placeholder="Categoria"
                  style={{
                    flex: 1,
                    minWidth: '130px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #263042',
                    backgroundColor: '#0b0d12',
                    color: '#f9fafb'
                  }}
                />

                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={precoProduto}
                  onChange={(e) => setPrecoProduto(e.target.value)}
                  placeholder="Preço (ex: 79.90)"
                  style={{
                    width: '145px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #263042',
                    backgroundColor: '#0b0d12',
                    color: '#f9fafb'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                <input
                  type="url"
                  value={imagemUrlProduto}
                  onChange={(e) => setImagemUrlProduto(e.target.value)}
                  placeholder="Opção 1: URL da imagem (https://...)"
                  style={{
                    flex: 2,
                    minWidth: '210px',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid #263042',
                    backgroundColor: '#0b0d12',
                    color: '#f9fafb'
                  }}
                />

                <input
                  ref={inputArquivoRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => setArquivoImagem(e.target.files?.[0] || null)}
                  style={{
                    flex: 1,
                    minWidth: '190px',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #263042',
                    backgroundColor: '#0b0d12',
                    color: '#9ca3af'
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
                    color: '#d1d5db',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={disponivelProduto}
                    onChange={(e) => setDisponivelProduto(e.target.checked)}
                  />
                  Produto disponível na vitrine
                </label>

                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                  {editandoId !== null && (
                    <button
                      type="button"
                      onClick={limparFormulario}
                      disabled={salvando}
                      style={{
                        padding: '0.65rem 1rem',
                        borderRadius: '8px',
                        border: '1px solid #263042',
                        backgroundColor: '#181e2b',
                        color: '#d1d5db',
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
                      padding: '0.65rem 1.2rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: editandoId !== null ? '#2563eb' : '#16a34a',
                      color: '#fff',
                      fontWeight: 600,
                      cursor: salvando ? 'wait' : 'pointer',
                      opacity: salvando ? 0.75 : 1
                    }}
                  >
                    {salvando
                      ? 'Salvando...'
                      : editandoId !== null
                        ? 'Salvar alterações'
                        : 'Adicionar produto'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {carregando ? (
          <p style={{ color: '#9ca3af', marginBottom: '2.5rem' }}>
            Carregando catálogo...
          </p>
        ) : produtos.length === 0 ? (
          <p style={{ color: '#9ca3af', marginBottom: '2.5rem' }}>
            Nenhum produto disponível no momento.
          </p>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))',
              gap: '1.25rem',
              marginBottom: '2.5rem'
            }}
          >
            {produtos.map((produto) => (
              <article
                key={produto.id}
                style={{
                  backgroundColor: '#12161f',
                  border: '1px solid #1e2533',
                  borderRadius: '14px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1.15rem'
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
                        height: '165px',
                        objectFit: 'cover',
                        borderRadius: '10px',
                        border: '1px solid #1e2533',
                        marginBottom: '0.75rem',
                        backgroundColor: '#0b0d12'
                      }}
                    />
                  )}

                  <span
                    style={{
                      display: 'inline-block',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      padding: '0.25rem 0.6rem',
                      borderRadius: '999px',
                      backgroundColor: 'rgba(59, 130, 246, 0.14)',
                      color: '#93c5fd'
                    }}
                  >
                    {produto.categoria}
                  </span>

                  <h2 style={{ margin: '0.7rem 0 0.4rem', fontSize: '1.05rem', color: '#f9fafb' }}>
                    {produto.nome}
                  </h2>

                  <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                    {formatarMoeda(produto.preco)}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  <button
                    onClick={() => adicionarAoCarrinho(produto)}
                    style={{
                      padding: '0.65rem 1rem',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#3b82f6',
                      color: '#fff',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    Adicionar ao carrinho
                  </button>

                  {modoVendedor && (
                    <button
                      type="button"
                      onClick={() => iniciarEdicao(produto)}
                      style={{
                        padding: '0.55rem 1rem',
                        borderRadius: '8px',
                        border: '1px solid #263042',
                        backgroundColor: '#181e2b',
                        color: '#93c5fd',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      Editar produto
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        <section
          style={{
            backgroundColor: '#12161f',
            border: '1px solid #1e2533',
            borderRadius: '14px',
            padding: '1.5rem'
          }}
        >
          <h2 style={{ margin: '0 0 1rem', fontSize: '1.2rem', color: '#f9fafb' }}>
            Resumo do Carrinho
          </h2>

          {carrinho.length === 0 ? (
            <p style={{ color: '#9ca3af', margin: 0, fontSize: '0.925rem' }}>
              Seu carrinho está vazio no momento. Adicione algum produto da vitrine.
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
                    borderBottom: '1px solid #1e2533',
                    gap: '1rem',
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: '#f9fafb' }}>{item.nome}</div>
                    <div style={{ fontSize: '0.85rem', color: '#9ca3af' }}>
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
                        borderRadius: '7px',
                        border: '1px solid #263042',
                        backgroundColor: '#181e2b',
                        color: '#f3f4f6',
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
                        borderRadius: '7px',
                        border: '1px solid #263042',
                        backgroundColor: '#181e2b',
                        color: '#f3f4f6',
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
                  fontSize: '1.2rem',
                  color: '#f9fafb'
                }}
              >
                <span>Total do pedido</span>
                <strong>{formatarMoeda(totalValor)}</strong>
              </div>

              <a
                href={gerarLinkWhatsApp()}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'block',
                  textAlign: 'center',
                  marginTop: '1.25rem',
                  padding: '0.85rem 1rem',
                  borderRadius: '10px',
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  textDecoration: 'none',
                  fontWeight: 700,
                  fontSize: '0.95rem'
                }}
              >
                Finalizar compra no WhatsApp
              </a>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
import { useEffect, useRef, useState } from 'react';

const SUPABASE_URL = 'https://qrkowjrlfxypdvlrbnyk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_vNN9Qr0UXO8fn55y9FD7CQ_rwrs_SqV';
const BUCKET_IMAGENS = 'produtos';
const CHAVE_STORAGE_CATEGORIAS = 'brecho_ro_categorias_v1';
const CHAVE_SACOLA = 'brecho_reveste_sacola_v1';
const CHAVE_FAVORITOS = 'brecho_reveste_favoritos_v1';

// Música padrão da loja (coloque o arquivo em public/musica-fundo.mp3)
const URL_MUSICA_PADRAO = '/musica-fundo.mp3';
const VOLUME_MUSICA_PADRAO = 0.25;

// Personalização da marca, foto de fundo e contato
const NOME_LOJA = 'Brechó Online ReVeste';
const SUBTITULO_LOJA = 'Peças selecionadas com estilo, preço justo e pedido rápido no WhatsApp';
const IMAGEM_FUNDO_SITE =
  'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1600&q=80';
const INSTAGRAM_LOJA = '@brechoonlinereveste';
const LOCAL_RETIRADA = 'Retirada combinada via WhatsApp · Enviamos para toda a região';
const HORARIO_ATENDIMENTO = 'Todos os dias';

// Cupons de desconto ativos (código em maiúsculo -> percentual de desconto)



const CATEGORIAS_FALLBACK = [
  'Calças',
  'Sapatos',
  'Acessórios',
  'Camisetas',
  'Saias',
  'Outros'
];

const ESTADOS_PECA = [
  'Novo com etiqueta',
  'Seminovo',
  'Ótimo estado',
  'Bom estado'
];

const urlLimpa = SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1\/?$/, '');
const ENDPOINT_PRODUTOS = `${urlLimpa}/rest/v1/produtos`;
const ENDPOINT_CATEGORIAS = `${urlLimpa}/rest/v1/categorias`;

// Substitua pelo número real da loja: 55 (Brasil) + DDD + número (somente dígitos)
const TELEFONE_VENDEDOR = '5564993302005';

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

async function comprimirImagem(arquivo, larguraMax = 1100, qualidade = 0.82) {
  if (!arquivo || !arquivo.type.startsWith('image/')) return arquivo;

  return new Promise((resolve) => {
    const img = new Image();
    const urlTemp = URL.createObjectURL(arquivo);

    img.onload = () => {
      URL.revokeObjectURL(urlTemp);
      let { width, height } = img;

      if (width > larguraMax) {
        height = Math.round((height * larguraMax) / width);
        width = larguraMax;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(arquivo);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(arquivo);
            return;
          }
          const nomeBase = arquivo.name.replace(/\.[^/.]+$/, '');
          resolve(new File([blob], `${nomeBase}.jpg`, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        qualidade
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(urlTemp);
      resolve(arquivo);
    };

    img.src = urlTemp;
  });
}

function obterFotosProduto(produto) {
  const lista = [];
  if (produto.imagem_url) lista.push(produto.imagem_url);
  if (Array.isArray(produto.imagens_extras)) {
    for (const extra of produto.imagens_extras) {
      if (extra && !lista.includes(extra)) lista.push(extra);
    }
  }
  return lista;
}

export default function App() {
  const [ehMobile, setEhMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  const audioRef = useRef(null);
  const [musicaTocando, setMusicaTocando] = useState(false);

  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState(CATEGORIAS_FALLBACK);
  const [novaCategoria, setNovaCategoria] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [erroApi, setErroApi] = useState('');
  const [avisoCopia, setAvisoCopia] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [processandoId, setProcessandoId] = useState(null);

  const [abaAtiva, setAbaAtiva] = useState('Todas');
  const [tamanhoFiltro, setTamanhoFiltro] = useState('Todos');
  const [buscaNome, setBuscaNome] = useState('');
  const [ordenacao, setOrdenacao] = useState('recentes');
  const [apenasFavoritos, setApenasFavoritos] = useState(false);
  const [mostrarVendidos, setMostrarVendidos] = useState(false);

  const [indiceFotoCard, setIndiceFotoCard] = useState({});
  const [fotoZoom, setFotoZoom] = useState(null);

  const [favoritos, setFavoritos] = useState(() => {
    try {
      const salvo = localStorage.getItem(CHAVE_FAVORITOS);
      return salvo ? JSON.parse(salvo) : [];
    } catch {
      return [];
    }
  });

  const [carrinho, setCarrinho] = useState(() => {
    try {
      const salvo = localStorage.getItem(CHAVE_SACOLA);
      return salvo ? JSON.parse(salvo) : [];
    } catch {
      return [];
    }
  });

  const [cupomInput, setCupomInput] = useState('');
  const [cupomAplicado, setCupomAplicado] = useState(null);
  const [tipoEntrega, setTipoEntrega] = useState('Retirar no local');
  const [enderecoEntrega, setEnderecoEntrega] = useState('');
  const [formaPagamento, setFormaPagamento] = useState('Pix');

  const [modoVendedor, setModoVendedor] = useState(false);
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [usuarioInput, setUsuarioInput] = useState('');
  const [senhaInput, setSenhaInput] = useState('');
  const [erroLogin, setErroLogin] = useState('');

  const [editandoId, setEditandoId] = useState(null);
  const [nomeProduto, setNomeProduto] = useState('');
  const [categoriaProduto, setCategoriaProduto] = useState('Calças');
  const [tamanhoProduto, setTamanhoProduto] = useState('M');
  const [estadoProduto, setEstadoProduto] = useState('Seminovo');
  const [precoProduto, setPrecoProduto] = useState('');
  const [imagemUrlProduto, setImagemUrlProduto] = useState('');
  const [imagensExtrasTexto, setImagensExtrasTexto] = useState('');
  const [arquivosImagens, setArquivosImagens] = useState([]);
  const [disponivelProduto, setDisponivelProduto] = useState(true);

  const inputArquivoRef = useRef(null);

  useEffect(() => {
    const atualizarTamanhoTela = () => {
      setEhMobile(window.innerWidth < 640);
    };
    window.addEventListener('resize', atualizarTamanhoTela);
    return () => window.removeEventListener('resize', atualizarTamanhoTela);
  }, []);

  // Tenta iniciar automaticamente ao abrir e garante reprodução no primeiro gesto em telas sensíveis ao toque
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = VOLUME_MUSICA_PADRAO;
    audio.loop = true;

    let desbloqueado = false;
    let pausadoManual = false;

    const limparOuvintes = () => {
      document.removeEventListener('pointerdown', tocarNoPrimeiroGesto, true);
      document.removeEventListener('touchstart', tocarNoPrimeiroGesto, true);
      document.removeEventListener('keydown', tocarNoPrimeiroGesto, true);
    };

    const tocarNoPrimeiroGesto = async () => {
      if (desbloqueado || pausadoManual || !audioRef.current) return;
      try {
        audioRef.current.volume = VOLUME_MUSICA_PADRAO;
        audioRef.current.loop = true;
        await audioRef.current.play();
        desbloqueado = true;
        setMusicaTocando(true);
        limparOuvintes();
      } catch {
        // Mantém ouvintes ativos caso o áudio ainda esteja carregando
      }
    };

    const tentarAutoplayInicial = async () => {
      try {
        await audio.play();
        desbloqueado = true;
        setMusicaTocando(true);
        limparOuvintes();
      } catch {
        setMusicaTocando(false);
        document.addEventListener('pointerdown', tocarNoPrimeiroGesto, {
          capture: true,
          passive: true
        });
        document.addEventListener('touchstart', tocarNoPrimeiroGesto, {
          capture: true,
          passive: true
        });
        document.addEventListener('keydown', tocarNoPrimeiroGesto, { capture: true });
      }
    };

    tentarAutoplayInicial();

    const aoPausar = () => {
      if (audio.paused && !desbloqueado) {
        pausadoManual = true;
      }
    };

    audio.addEventListener('pause', aoPausar);

    return () => {
      audio.removeEventListener('pause', aoPausar);
      limparOuvintes();
    };
  }, []);

  const alternarMusica = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!audio.paused) {
      audio.pause();
      setMusicaTocando(false);
      return;
    }

    try {
      audio.volume = VOLUME_MUSICA_PADRAO;
      audio.loop = true;
      await audio.play();
      setMusicaTocando(true);
    } catch {
      setErroApi('Não foi possível reproduzir o arquivo de áudio.');
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_SACOLA, JSON.stringify(carrinho));
    } catch {
      // Ignora erro de armazenamento local
    }
  }, [carrinho]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_FAVORITOS, JSON.stringify(favoritos));
    } catch {
      // Ignora erro de armazenamento local
    }
  }, [favoritos]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const buscaUrl = params.get('peca');
    if (buscaUrl) {
      setBuscaNome(buscaUrl);
    }
  }, []);

  useEffect(() => {
    async function carregarDadosIniciais() {
      try {
        setCarregando(true);
        setErroApi('');

        const [respProdutos, respCategorias] = await Promise.all([
          fetch(`${ENDPOINT_PRODUTOS}?select=*&order=id.desc`, {
            headers: headersSupabase
          }),
          fetch(`${ENDPOINT_CATEGORIAS}?select=*&order=id.asc`, {
            headers: headersSupabase
          }).catch(() => null)
        ]);

        const corpoProdutos = await respProdutos.json().catch(() => null);
        if (!respProdutos.ok) {
          const detalhe =
            corpoProdutos?.message || corpoProdutos?.error || `HTTP ${respProdutos.status}`;
          throw new Error(detalhe);
        }

        const listaProdutos = Array.isArray(corpoProdutos) ? corpoProdutos : [];
        setProdutos(listaProdutos);

        setCarrinho((atual) =>
          atual.filter((itemSacola) => {
            const noBanco = listaProdutos.find((p) => p.id === itemSacola.id);
            return noBanco && noBanco.disponivel !== false;
          })
        );

        let listaCategorias = [...CATEGORIAS_FALLBACK];
        if (respCategorias && respCategorias.ok) {
          const corpoCat = await respCategorias.json().catch(() => null);
          if (Array.isArray(corpoCat) && corpoCat.length > 0) {
            listaCategorias = corpoCat.map((c) => c.nome).filter(Boolean);
          }
        }

        for (const prod of listaProdutos) {
          const cat = (prod.categoria || '').trim();
          if (cat && !listaCategorias.some((item) => item.toLowerCase() === cat.toLowerCase())) {
            listaCategorias.push(cat);
          }
        }

        setCategorias(listaCategorias);
        if (listaCategorias.length > 0) {
          setCategoriaProduto(listaCategorias[0]);
        }
      } catch (erro) {
        setErroApi(`Não foi possível carregar a loja: ${erro.message}`);
        console.error(erro);
      } finally {
        setCarregando(false);
      }
    }

    carregarDadosIniciais();
  }, []);

  const alternarFavorito = (id) => {
    setFavoritos((atual) =>
      atual.includes(id) ? atual.filter((item) => item !== id) : [...atual, id]
    );
  };

  const compartilharPeca = async (produto) => {
    const urlBase = `${window.location.origin}${window.location.pathname}?peca=${encodeURIComponent(produto.nome)}`;
    const texto = `Olha essa peça no ${NOME_LOJA}: ${produto.nome} (${produto.tamanho || 'Único'}) por ${formatarMoeda(produto.preco)}!`;

    try {
      if (navigator.share) {
        await navigator.share({ title: produto.nome, text: texto, url: urlBase });
        return;
      }
      await navigator.clipboard.writeText(`${texto}\n${urlBase}`);
      setAvisoCopia(`Link de "${produto.nome}" copiado! Cole nos Status ou Instagram.`);
      setTimeout(() => setAvisoCopia(''), 3500);
    } catch {
      setAvisoCopia(`Link da peça: ${urlBase}`);
      setTimeout(() => setAvisoCopia(''), 4000);
    }
  };

  const adicionarCategoria = async (e) => {
    e.preventDefault();
    const limpa = novaCategoria.trim();
    if (!limpa) return;

    if (categorias.some((c) => c.toLowerCase() === limpa.toLowerCase())) {
      setErroApi('Essa categoria já existe.');
      return;
    }

    try {
      setSalvando(true);
      setErroApi('');

      const resposta = await fetch(ENDPOINT_CATEGORIAS, {
        method: 'POST',
        headers: {
          ...headersSupabase,
          Prefer: 'return=representation'
        },
        body: JSON.stringify({ nome: limpa })
      });

      if (!resposta.ok) {
        const corpo = await resposta.json().catch(() => null);
        throw new Error(corpo?.message || `HTTP ${resposta.status}`);
      }

      setCategorias((atual) => [...atual, limpa]);
      setCategoriaProduto(limpa);
      setNovaCategoria('');
    } catch (erro) {
      setErroApi(`Erro ao criar categoria no Supabase: ${erro.message}`);
      console.error(erro);
    } finally {
      setSalvando(false);
    }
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

      const destino =
        categorias.find(
          (c) => c.toLowerCase() === 'outros' && c.toLowerCase() !== alvo.toLowerCase()
        ) || 'Outros';

      const pecasAfetadas = produtos.filter(
        (p) => (p.categoria || '').trim().toLowerCase() === alvo.toLowerCase()
      );

      if (pecasAfetadas.length > 0) {
        const respMove = await fetch(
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

        if (!respMove.ok) {
          const corpo = await respMove.json().catch(() => null);
          throw new Error(corpo?.message || `HTTP ${respMove.status}`);
        }

        setProdutos((atual) =>
          atual.map((p) =>
            (p.categoria || '').trim().toLowerCase() === alvo.toLowerCase()
              ? { ...p, categoria: destino }
              : p
          )
        );
      }

      await fetch(`${ENDPOINT_CATEGORIAS}?nome=eq.${encodeURIComponent(alvo)}`, {
        method: 'DELETE',
        headers: {
          ...headersSupabase,
          Prefer: 'return=minimal'
        }
      });

      const restantes = categorias.filter((c) => c.toLowerCase() !== alvo.toLowerCase());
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
    setTamanhoProduto('M');
    setEstadoProduto('Seminovo');
    setPrecoProduto('');
    setImagemUrlProduto('');
    setImagensExtrasTexto('');
    setArquivosImagens([]);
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
    setTamanhoProduto(produto.tamanho || 'Único');
    setEstadoProduto(produto.estado || 'Seminovo');
    setPrecoProduto(String(produto.preco ?? ''));
    setImagemUrlProduto(produto.imagem_url || '');
    setImagensExtrasTexto(
      Array.isArray(produto.imagens_extras) ? produto.imagens_extras.join(', ') : ''
    );
    setArquivosImagens([]);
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
    setMostrarVendidos(false);
    limparFormulario();
  };

  const enviarArquivoParaStorage = async (arquivoOriginal) => {
    const arquivoOtimizado = await comprimirImagem(arquivoOriginal);
    const extensao = arquivoOtimizado.name.split('.').pop()?.toLowerCase() || 'jpg';
    const nomeArquivo = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensao}`;
    const caminhoUpload = `${urlLimpa}/storage/v1/object/${BUCKET_IMAGENS}/${nomeArquivo}`;

    const respostaUpload = await fetch(caminhoUpload, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': arquivoOtimizado.type || 'image/jpeg',
        'x-upsert': 'true'
      },
      body: arquivoOtimizado
    });

    if (!respostaUpload.ok) {
      const erroTexto = await respostaUpload.text().catch(() => '');
      throw new Error(`Falha no upload da imagem: ${erroTexto || respostaUpload.status}`);
    }

    return `${urlLimpa}/storage/v1/object/public/${BUCKET_IMAGENS}/${nomeArquivo}`;
  };

  const resolverImagensProduto = async () => {
    const urlsEnviadas = [];
    for (const arq of arquivosImagens) {
      const urlPublica = await enviarArquivoParaStorage(arq);
      urlsEnviadas.push(urlPublica);
    }

    const extrasManuais = imagensExtrasTexto
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter(Boolean);

    const principal = urlsEnviadas[0] || imagemUrlProduto.trim() || null;
    const extras = [...urlsEnviadas.slice(1), ...extrasManuais].filter(
      (u) => u && u !== principal
    );

    return { principal, extras };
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

      const { principal, extras } = await resolverImagensProduto();
      const categoriaFinal = categoriaProduto.trim() || categorias[0] || 'Outros';

      const payload = {
        nome: nomeProduto.trim(),
        categoria: categoriaFinal,
        tamanho: tamanhoProduto.trim() || 'Único',
        estado: estadoProduto.trim() || 'Seminovo',
        preco: precoNumerico,
        imagem_url: principal,
        imagens_extras: extras,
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
        setProdutos((atual) =>
          atual.map((item) => (item.id === editandoId ? { ...item, ...produtoSalvo } : item))
        );
        setCarrinho((atual) =>
          produtoSalvo?.disponivel === false
            ? atual.filter((item) => item.id !== editandoId)
            : atual.map((item) =>
                item.id === editandoId ? { ...item, ...produtoSalvo } : item
              )
        );
      } else if (produtoSalvo) {
        setProdutos((atual) => [produtoSalvo, ...atual]);
      }

      limparFormulario();
    } catch (erro) {
      setErroApi(`Erro ao salvar na nuvem: ${erro.message}`);
      console.error(erro);
    } finally {
      setSalvando(false);
    }
  };

  const alternarDisponibilidadePeca = async (produto) => {
    const novoStatus = produto.disponivel === false;
    try {
      setProcessandoId(produto.id);
      setErroApi('');

      const resposta = await fetch(`${ENDPOINT_PRODUTOS}?id=eq.${produto.id}`, {
        method: 'PATCH',
        headers: {
          ...headersSupabase,
          Prefer: 'return=representation'
        },
        body: JSON.stringify({ disponivel: novoStatus })
      });

      const corpo = await resposta.json().catch(() => null);
      if (!resposta.ok) {
        throw new Error(corpo?.message || `HTTP ${resposta.status}`);
      }

      setProdutos((atual) =>
        atual.map((item) =>
          item.id === produto.id ? { ...item, disponivel: novoStatus } : item
        )
      );

      if (!novoStatus) {
        setCarrinho((atual) => atual.filter((item) => item.id !== produto.id));
      }
    } catch (erro) {
      setErroApi(`Erro ao atualizar status da peça: ${erro.message}`);
      console.error(erro);
    } finally {
      setProcessandoId(null);
    }
  };

  const excluirProduto = async (produto) => {
    const confirmar = window.confirm(`Deseja realmente excluir a peça "${produto.nome}"?`);
    if (!confirmar) return;

    try {
      setProcessandoId(produto.id);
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
        throw new Error(corpo?.message || `HTTP ${resposta.status}`);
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
      setProcessandoId(null);
    }
  };

  const adicionarAoCarrinho = (produto) => {
    if (produto.disponivel === false) return;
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
        .map((item) => (item.id === id ? { ...item, qtd: item.qtd + delta } : item))
        .filter((item) => item.qtd > 0)
    );
  };

  const aplicarCupom = (e) => {
    e.preventDefault();
    const codigo = cupomInput.trim().toUpperCase();
    if (!codigo) return;
    const percentual = CUPONS_DESCONTO[codigo];
    if (!percentual) {
      setErroApi('Cupom inválido ou expirado.');
      return;
    }
    setErroApi('');
    setCupomAplicado({ codigo, percentual });
    setCupomInput('');
  };

  const pecasAtivas = produtos.filter((p) => p.disponivel !== false);
  const pecasVendidas = produtos.filter((p) => p.disponivel === false);
  const baseListagem = modoVendedor && mostrarVendidos ? pecasVendidas : pecasAtivas;

  const valorTotalEstoque = pecasAtivas.reduce((s, p) => s + Number(p.preco || 0), 0);
  const valorTotalVendido = pecasVendidas.reduce((s, p) => s + Number(p.preco || 0), 0);

  const tamanhosDisponiveis = [
    'Todos',
    ...Array.from(
      new Set(baseListagem.map((p) => (p.tamanho || '').trim()).filter(Boolean))
    )
  ];

  const contarPorCategoria = (nomeAba) => {
    if (nomeAba === 'Todas') return baseListagem.length;
    return baseListagem.filter(
      (p) => (p.categoria || '').trim().toLowerCase() === nomeAba.toLowerCase()
    ).length;
  };

  const produtosFiltrados = baseListagem
    .filter((p) => {
      if (apenasFavoritos && !favoritos.includes(p.id)) return false;
      if (abaAtiva !== 'Todas') {
        const cat = (p.categoria || '').trim().toLowerCase();
        if (cat !== abaAtiva.toLowerCase()) return false;
      }
      if (tamanhoFiltro !== 'Todos') {
        if ((p.tamanho || '').trim().toLowerCase() !== tamanhoFiltro.toLowerCase()) {
          return false;
        }
      }
      if (buscaNome.trim()) {
        const termo = buscaNome.trim().toLowerCase();
        const alvoBusca = `${p.nome || ''} ${p.tamanho || ''} ${p.estado || ''}`.toLowerCase();
        if (!alvoBusca.includes(termo)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (ordenacao === 'menor-preco') return Number(a.preco) - Number(b.preco);
      if (ordenacao === 'maior-preco') return Number(b.preco) - Number(a.preco);
      return Number(b.id) - Number(a.id);
    });

  const totalItens = carrinho.reduce((soma, item) => soma + item.qtd, 0);
  const subtotalValor = carrinho.reduce(
    (soma, item) => soma + Number(item.preco) * item.qtd,
    0
  );
  const valorDesconto = cupomAplicado
    ? (subtotalValor * cupomAplicado.percentual) / 100
    : 0;
  const totalFinal = Math.max(0, subtotalValor - valorDesconto);

  const gerarLinkWhatsApp = () => {
    const linhasItens = carrinho
      .map((item) => {
        const detalhes = [item.tamanho, item.estado].filter(Boolean).join(' · ');
        return `• ${item.qtd}x ${item.nome}${detalhes ? ` (${detalhes})` : ''} — ${formatarMoeda(Number(item.preco) * item.qtd)}`;
      })
      .join('\n');

    const detalhesEntrega =
      tipoEntrega === 'Entrega' && enderecoEntrega.trim()
        ? `${tipoEntrega} (${enderecoEntrega.trim()})`
        : tipoEntrega;

    const linhasResumo = [
      `Olá! Tenho interesse nestas peças do *${NOME_LOJA}*:`,
      '',
      linhasItens,
      '',
      `*Subtotal:* ${formatarMoeda(subtotalValor)}`
    ];

    if (cupomAplicado) {
      linhasResumo.push(
        `*Cupom (${cupomAplicado.codigo} -${cupomAplicado.percentual}%):* -${formatarMoeda(valorDesconto)}`
      );
    }

    linhasResumo.push(
      `*Total final:* ${formatarMoeda(totalFinal)}`,
      `*Recebimento:* ${detalhesEntrega}`,
      `*Pagamento:* ${formaPagamento}`
    );

    return `https://wa.me/${TELEFONE_VENDEDOR}?text=${encodeURIComponent(linhasResumo.join('\n'))}`;
  };

  const estiloInput = {
    padding: ehMobile ? '0.6rem 0.75rem' : '0.7rem 0.9rem',
    borderRadius: '10px',
    border: `1px solid ${TEMA.borda}`,
    backgroundColor: TEMA.cardInterno,
    color: TEMA.textoPrincipal,
    outline: 'none',
    boxSizing: 'border-box'
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        boxSizing: 'border-box',
        backgroundColor: TEMA.fundoBase,
        backgroundImage: `linear-gradient(180deg, rgba(16, 11, 13, 0.82) 0%, rgba(18, 14, 16, 0.93) 45%, rgba(14, 10, 12, 0.97) 100%), url("${IMAGEM_FUNDO_SITE}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed',
        color: TEMA.textoPrincipal,
        padding: ehMobile ? '0.85rem 0.65rem 2.25rem' : '1.5rem 2rem 3rem',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif"
      }}
    >
      <audio ref={audioRef} src={URL_MUSICA_PADRAO} preload="auto" />

      {fotoZoom && (
        <div
          onClick={() => setFotoZoom(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(8, 6, 7, 0.90)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: ehMobile ? '0.85rem' : '1.5rem',
            zIndex: 1000,
            cursor: 'zoom-out'
          }}
        >
          <img
            src={fotoZoom.fotos[fotoZoom.indice]}
            alt={fotoZoom.nome}
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '94vw',
              maxHeight: '78vh',
              borderRadius: '16px',
              border: `1px solid ${TEMA.bordaForte}`,
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.7)',
              cursor: 'default'
            }}
          />

          {fotoZoom.fotos.length > 1 && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                display: 'flex',
                gap: '0.75rem',
                marginTop: '0.9rem',
                alignItems: 'center'
              }}
            >
              <button
                type="button"
                onClick={() =>
                  setFotoZoom((atual) => ({
                    ...atual,
                    indice: (atual.indice - 1 + atual.fotos.length) % atual.fotos.length
                  }))
                }
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '8px',
                  border: `1px solid ${TEMA.bordaForte}`,
                  backgroundColor: TEMA.card,
                  color: TEMA.textoPrincipal,
                  cursor: 'pointer'
                }}
              >
                Anterior
              </button>
              <span style={{ fontSize: '0.88rem', color: TEMA.destaqueDourado }}>
                Foto {fotoZoom.indice + 1} de {fotoZoom.fotos.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setFotoZoom((atual) => ({
                    ...atual,
                    indice: (atual.indice + 1) % atual.fotos.length
                  }))
                }
                style={{
                  padding: '0.45rem 0.9rem',
                  borderRadius: '8px',
                  border: `1px solid ${TEMA.bordaForte}`,
                  backgroundColor: TEMA.card,
                  color: TEMA.textoPrincipal,
                  cursor: 'pointer'
                }}
              >
                Próxima
              </button>
            </div>
          )}

          <p style={{ marginTop: '0.75rem', color: TEMA.textoSecundario, fontSize: '0.9rem' }}>
            {fotoZoom.nome} — clique fora da foto para fechar
          </p>
        </div>
      )}

      <div style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
        <header
          style={{
            backgroundColor: TEMA.card,
            backdropFilter: 'blur(10px)',
            border: `1px solid ${TEMA.borda}`,
            borderRadius: '18px',
            padding: ehMobile ? '1rem' : '1.5rem 1.75rem',
            marginBottom: ehMobile ? '1rem' : '1.5rem',
            boxShadow: '0 14px 35px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: ehMobile ? '0.85rem' : '1.1rem'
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
                fontSize: ehMobile ? '1.5rem' : '1.95rem',
                fontFamily: "Georgia, 'Times New Roman', serif",
                letterSpacing: '0.01em',
                color: TEMA.textoPrincipal
              }}
            >
              {NOME_LOJA}
            </h1>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.9rem', color: TEMA.textoSecundario }}>
              {SUBTITULO_LOJA}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={alternarMusica}
              style={{
                padding: ehMobile ? '0.5rem 0.75rem' : '0.6rem 0.95rem',
                borderRadius: '12px',
                border: `1px solid ${musicaTocando ? TEMA.destaqueDourado : TEMA.borda}`,
                backgroundColor: musicaTocando ? TEMA.badgeFundo : TEMA.cardInterno,
                color: musicaTocando ? TEMA.destaqueDourado : TEMA.textoSecundario,
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              {musicaTocando ? 'Música: Ligada' : 'Ativar Música'}
            </button>

            <button
              type="button"
              onClick={() => setApenasFavoritos((atual) => !atual)}
              style={{
                padding: ehMobile ? '0.5rem 0.75rem' : '0.6rem 0.95rem',
                borderRadius: '12px',
                border: `1px solid ${apenasFavoritos ? TEMA.destaqueDourado : TEMA.borda}`,
                backgroundColor: apenasFavoritos ? TEMA.destaqueDourado : TEMA.cardInterno,
                color: apenasFavoritos ? TEMA.destaqueTextoBotao : TEMA.textoPrincipal,
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              Favoritos ({favoritos.length})
            </button>

            <div
              style={{
                backgroundColor: TEMA.cardInterno,
                border: `1px solid ${TEMA.borda}`,
                borderRadius: '12px',
                padding: ehMobile ? '0.5rem 0.75rem' : '0.6rem 1rem',
                fontSize: '0.88rem'
              }}
            >
              Sacola: <strong>{totalItens}</strong> ·{' '}
              <strong style={{ color: TEMA.destaqueDourado }}>{formatarMoeda(totalFinal)}</strong>
            </div>

            {modoVendedor ? (
              <button
                onClick={sairModoVendedor}
                style={{
                  padding: ehMobile ? '0.5rem 0.75rem' : '0.6rem 1rem',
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
                  padding: ehMobile ? '0.5rem 0.75rem' : '0.6rem 1rem',
                  borderRadius: '10px',
                  border: `1px solid ${TEMA.bordaForte}`,
                  backgroundColor: TEMA.cardInterno,
                  color: TEMA.destaqueDourado,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Painel do Vendedor
              </button>
            )}
          </div>
        </header>

        <nav
          aria-label="Categorias de produtos"
          role="tablist"
          style={{
            display: 'flex',
            gap: '0.45rem',
            flexWrap: 'wrap',
            marginBottom: '0.85rem',
            padding: ehMobile ? '0.45rem' : '0.55rem',
            borderRadius: '16px',
            backgroundColor: TEMA.card,
            backdropFilter: 'blur(10px)',
            border: `1px solid ${TEMA.borda}`
          }}
        >
          {['Todas', ...categorias].map((aba) => {
            const ativa = abaAtiva === aba;
            const qtdAba = contarPorCategoria(aba);
            return (
              <button
                key={aba}
                type="button"
                role="tab"
                aria-selected={ativa}
                onClick={() => setAbaAtiva(aba)}
                style={{
                  padding: ehMobile ? '0.42rem 0.7rem' : '0.5rem 0.95rem',
                  borderRadius: '11px',
                  border: `1px solid ${ativa ? TEMA.destaqueDourado : 'transparent'}`,
                  backgroundColor: ativa ? TEMA.destaqueDourado : TEMA.cardInterno,
                  color: ativa ? TEMA.destaqueTextoBotao : TEMA.textoSecundario,
                  fontWeight: ativa ? 700 : 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                {aba} ({qtdAba})
              </button>
            );
          })}
        </nav>

        {tamanhosDisponiveis.length > 1 && (
          <div
            style={{
              display: 'flex',
              gap: '0.4rem',
              flexWrap: 'wrap',
              alignItems: 'center',
              marginBottom: '0.9rem'
            }}
          >
            <span style={{ fontSize: '0.82rem', color: TEMA.textoSecundario, marginRight: '0.2rem' }}>
              Tamanho:
            </span>
            {tamanhosDisponiveis.map((tam) => {
              const ativo = tamanhoFiltro === tam;
              return (
                <button
                  key={tam}
                  type="button"
                  onClick={() => setTamanhoFiltro(tam)}
                  style={{
                    padding: '0.3rem 0.65rem',
                    borderRadius: '999px',
                    border: `1px solid ${ativo ? TEMA.destaqueDourado : TEMA.borda}`,
                    backgroundColor: ativo ? TEMA.destaqueDourado : TEMA.card,
                    color: ativo ? TEMA.destaqueTextoBotao : TEMA.textoSecundario,
                    fontWeight: 600,
                    fontSize: '0.76rem',
                    cursor: 'pointer'
                  }}
                >
                  {tam}
                </button>
              );
            })}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.65rem',
            marginBottom: ehMobile ? '1.1rem' : '1.5rem'
          }}
        >
          <input
            type="search"
            value={buscaNome}
            onChange={(e) => setBuscaNome(e.target.value)}
            placeholder="Buscar peça por nome, tamanho ou estado..."
            style={{ ...estiloInput, flex: 2, minWidth: ehMobile ? '100%' : '220px' }}
          />

          <select
            value={ordenacao}
            onChange={(e) => setOrdenacao(e.target.value)}
            aria-label="Ordenar peças"
            style={{ ...estiloInput, flex: 1, minWidth: ehMobile ? '100%' : '180px', cursor: 'pointer' }}
          >
            <option value="recentes">Ordenar: Mais recentes</option>
            <option value="menor-preco">Ordenar: Menor preço</option>
            <option value="maior-preco">Ordenar: Maior preço</option>
          </select>

          {modoVendedor && (
            <button
              type="button"
              onClick={() => setMostrarVendidos((atual) => !atual)}
              style={{
                padding: '0.65rem 1rem',
                borderRadius: '10px',
                border: `1px solid ${TEMA.bordaForte}`,
                backgroundColor: mostrarVendidos ? TEMA.destaqueDourado : TEMA.card,
                color: mostrarVendidos ? TEMA.destaqueTextoBotao : TEMA.destaqueDourado,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              {mostrarVendidos
                ? `Ver disponíveis (${pecasAtivas.length})`
                : `Ver vendidas (${pecasVendidas.length})`}
            </button>
          )}
        </div>

        {avisoCopia && (
          <div
            style={{
              backgroundColor: 'rgba(22, 163, 74, 0.25)',
              border: '1px solid #22c55e',
              color: '#bbf7d0',
              padding: '0.75rem 1rem',
              borderRadius: '12px',
              marginBottom: '1.25rem',
              fontSize: '0.88rem'
            }}
          >
            {avisoCopia}
          </div>
        )}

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
              padding: ehMobile ? '1rem' : '1.5rem',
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
              padding: ehMobile ? '1rem' : '1.5rem',
              marginBottom: '2rem',
              boxShadow: '0 12px 30px rgba(0, 0, 0, 0.35)'
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '0.75rem',
                marginBottom: '1.5rem',
                paddingBottom: '1.25rem',
                borderBottom: `1px solid ${TEMA.borda}`
              }}
            >
              <div
                style={{
                  backgroundColor: TEMA.cardInterno,
                  border: `1px solid ${TEMA.borda}`,
                  borderRadius: '12px',
                  padding: '0.85rem 1rem'
                }}
              >
                <div style={{ fontSize: '0.78rem', color: TEMA.textoSecundario }}>
                  Peças disponíveis
                </div>
                <strong style={{ fontSize: '1.25rem', color: TEMA.textoPrincipal }}>
                  {pecasAtivas.length}
                </strong>
              </div>

              <div
                style={{
                  backgroundColor: TEMA.cardInterno,
                  border: `1px solid ${TEMA.borda}`,
                  borderRadius: '12px',
                  padding: '0.85rem 1rem'
                }}
              >
                <div style={{ fontSize: '0.78rem', color: TEMA.textoSecundario }}>
                  Valor em vitrine
                </div>
                <strong style={{ fontSize: '1.25rem', color: TEMA.destaqueDourado }}>
                  {formatarMoeda(valorTotalEstoque)}
                </strong>
              </div>

              <div
                style={{
                  backgroundColor: TEMA.cardInterno,
                  border: `1px solid ${TEMA.borda}`,
                  borderRadius: '12px',
                  padding: '0.85rem 1rem'
                }}
              >
                <div style={{ fontSize: '0.78rem', color: TEMA.textoSecundario }}>
                  Peças vendidas ({pecasVendidas.length})
                </div>
                <strong style={{ fontSize: '1.25rem', color: '#4ade80' }}>
                  {formatarMoeda(valorTotalVendido)}
                </strong>
              </div>
            </div>

            <h2 style={{ margin: '0 0 0.9rem', fontSize: '1.15rem', color: TEMA.destaqueDourado }}>
              Gerenciar Categorias
            </h2>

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
                  style={{ ...estiloInput, flex: 1, minWidth: '150px', cursor: 'pointer' }}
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
                  style={{ ...estiloInput, width: '140px' }}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <input
                  type="text"
                  value={tamanhoProduto}
                  onChange={(e) => setTamanhoProduto(e.target.value)}
                  placeholder="Tamanho (ex: M, 38, Único)"
                  style={{ ...estiloInput, flex: 1, minWidth: '150px' }}
                />

                <select
                  value={estadoProduto}
                  onChange={(e) => setEstadoProduto(e.target.value)}
                  aria-label="Estado da peça"
                  style={{ ...estiloInput, flex: 1, minWidth: '170px', cursor: 'pointer' }}
                >
                  {ESTADOS_PECA.map((est) => (
                    <option key={est} value={est}>
                      {est}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                <input
                  type="url"
                  value={imagemUrlProduto}
                  onChange={(e) => setImagemUrlProduto(e.target.value)}
                  placeholder="URL da foto principal (https://...)"
                  style={{ ...estiloInput, flex: 2, minWidth: '210px' }}
                />

                <input
                  ref={inputArquivoRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => setArquivosImagens(Array.from(e.target.files || []))}
                  title="Você pode selecionar uma ou várias fotos de uma vez"
                  style={{
                    ...estiloInput,
                    flex: 1,
                    minWidth: '210px',
                    padding: '0.52rem 0.75rem',
                    color: TEMA.textoSecundario
                  }}
                />
              </div>

              <input
                type="text"
                value={imagensExtrasTexto}
                onChange={(e) => setImagensExtrasTexto(e.target.value)}
                placeholder="URLs extras opcionais (separe por vírgula para criar galeria de fotos)"
                style={estiloInput}
              />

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
                      ? 'Otimizando e salvando...'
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
            Carregando peças do {NOME_LOJA}...
          </p>
        ) : produtosFiltrados.length === 0 ? (
          <div
            style={{
              backgroundColor: TEMA.card,
              backdropFilter: 'blur(8px)',
              border: `1px solid ${TEMA.borda}`,
              borderRadius: '16px',
              padding: ehMobile ? '1rem' : '1.5rem',
              marginBottom: '2.5rem',
              color: TEMA.textoSecundario
            }}
          >
            Nenhuma peça encontrada com os filtros atuais.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: ehMobile
                ? 'repeat(auto-fill, minmax(155px, 1fr))'
                : 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: ehMobile ? '0.75rem' : '1.35rem',
              marginBottom: ehMobile ? '1.75rem' : '2.5rem'
            }}
          >
            {produtosFiltrados.map((produto) => {
              const fotos = obterFotosProduto(produto);
              const idxAtual = (indiceFotoCard[produto.id] || 0) % Math.max(1, fotos.length);
              const fotoExibida = fotos[idxAtual];
              const ehFavorito = favoritos.includes(produto.id);

              return (
                <article
                  key={produto.id}
                  style={{
                    backgroundColor: TEMA.card,
                    backdropFilter: 'blur(8px)',
                    border: `1px solid ${TEMA.borda}`,
                    borderRadius: '16px',
                    padding: ehMobile ? '0.8rem' : '1.15rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: ehMobile ? '0.75rem' : '1.1rem',
                    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.35)',
                    opacity: produto.disponivel === false ? 0.78 : 1
                  }}
                >
                  <div>
                    {fotoExibida && (
                      <div style={{ position: 'relative', marginBottom: ehMobile ? '0.6rem' : '0.85rem' }}>
                        <img
                          src={fotoExibida}
                          alt={produto.nome}
                          onClick={() =>
                            setFotoZoom({
                              fotos,
                              indice: idxAtual,
                              nome: produto.nome
                            })
                          }
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          title="Clique para ampliar"
                          style={{
                            width: '100%',
                            height: ehMobile ? '155px' : '215px',
                            objectFit: 'cover',
                            borderRadius: '12px',
                            border: `1px solid ${TEMA.borda}`,
                            backgroundColor: TEMA.cardInterno,
                            cursor: 'zoom-in',
                            display: 'block'
                          }}
                        />

                        {fotos.length > 1 && (
                          <div
                            style={{
                              position: 'absolute',
                              bottom: '8px',
                              left: '8px',
                              right: '8px',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center'
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setIndiceFotoCard((prev) => ({
                                  ...prev,
                                  [produto.id]: (idxAtual - 1 + fotos.length) % fotos.length
                                }))
                              }
                              style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '999px',
                                border: 'none',
                                backgroundColor: 'rgba(18, 14, 16, 0.82)',
                                color: '#fff',
                                cursor: 'pointer',
                                fontWeight: 700
                              }}
                            >
                              ‹
                            </button>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                padding: '0.18rem 0.55rem',
                                borderRadius: '999px',
                                backgroundColor: 'rgba(18, 14, 16, 0.82)',
                                color: TEMA.destaqueDourado,
                                fontWeight: 700
                              }}
                            >
                              {idxAtual + 1}/{fotos.length}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setIndiceFotoCard((prev) => ({
                                  ...prev,
                                  [produto.id]: (idxAtual + 1) % fotos.length
                                }))
                              }
                              style={{
                                width: '28px',
                                height: '28px',
                                borderRadius: '999px',
                                border: 'none',
                                backgroundColor: 'rgba(18, 14, 16, 0.82)',
                                color: '#fff',
                                cursor: 'pointer',
                                fontWeight: 700
                              }}
                            >
                              ›
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            textTransform: 'uppercase',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '999px',
                            backgroundColor: TEMA.badgeFundo,
                            color: TEMA.destaqueDourado
                          }}
                        >
                          {produto.categoria}
                        </span>

                        {produto.tamanho && (
                          <span
                            style={{
                              fontSize: '0.66rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.5rem',
                              borderRadius: '999px',
                              backgroundColor: TEMA.cardInterno,
                              border: `1px solid ${TEMA.borda}`,
                              color: TEMA.textoPrincipal
                            }}
                          >
                            Tam: {produto.tamanho}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => alternarFavorito(produto.id)}
                        title={ehFavorito ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: ehFavorito ? '#f87171' : TEMA.textoSecundario,
                          fontSize: '1.1rem',
                          cursor: 'pointer',
                          padding: '0 0.15rem'
                        }}
                      >
                        {ehFavorito ? '♥' : '♡'}
                      </button>
                    </div>

                    <h2
                      style={{
                        margin: '0.55rem 0 0.2rem',
                        fontSize: ehMobile ? '0.96rem' : '1.08rem',
                        color: TEMA.textoPrincipal
                      }}
                    >
                      {produto.nome}
                    </h2>

                    {produto.estado && (
                      <p
                        style={{
                          margin: '0 0 0.4rem',
                          fontSize: '0.76rem',
                          color: TEMA.textoSecundario
                        }}
                      >
                        Estado: {produto.estado}
                      </p>
                    )}

                    <div
                      style={{
                        fontSize: ehMobile ? '1.05rem' : '1.2rem',
                        fontWeight: 700,
                        color: TEMA.destaqueDourado
                      }}
                    >
                      {formatarMoeda(produto.preco)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {produto.disponivel !== false ? (
                      <button
                        onClick={() => adicionarAoCarrinho(produto)}
                        style={{
                          padding: ehMobile ? '0.55rem 0.65rem' : '0.7rem 1rem',
                          borderRadius: '10px',
                          border: 'none',
                          backgroundColor: TEMA.destaqueDourado,
                          color: TEMA.destaqueTextoBotao,
                          fontWeight: 700,
                          fontSize: ehMobile ? '0.8rem' : '0.9rem',
                          cursor: 'pointer'
                        }}
                      >
                        Adicionar à sacola
                      </button>
                    ) : (
                      <div
                        style={{
                          textAlign: 'center',
                          padding: '0.55rem',
                          borderRadius: '10px',
                          backgroundColor: TEMA.perigoFundo,
                          color: TEMA.perigoTexto,
                          fontWeight: 700,
                          fontSize: '0.82rem'
                        }}
                      >
                        Peça Vendida
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => compartilharPeca(produto)}
                      style={{
                        padding: '0.45rem 0.65rem',
                        borderRadius: '10px',
                        border: `1px solid ${TEMA.borda}`,
                        backgroundColor: TEMA.cardInterno,
                        color: TEMA.textoSecundario,
                        fontWeight: 600,
                        fontSize: '0.78rem',
                        cursor: 'pointer'
                      }}
                    >
                      Compartilhar peça
                    </button>

                    {modoVendedor && (
                      <>
                        <button
                          type="button"
                          onClick={() => alternarDisponibilidadePeca(produto)}
                          disabled={processandoId === produto.id}
                          style={{
                            padding: '0.5rem 0.65rem',
                            borderRadius: '10px',
                            border: `1px solid ${TEMA.borda}`,
                            backgroundColor: TEMA.cardInterno,
                            color: TEMA.textoPrincipal,
                            fontWeight: 600,
                            fontSize: '0.8rem',
                            cursor: 'pointer'
                          }}
                        >
                          {produto.disponivel !== false
                            ? 'Marcar como vendida'
                            : 'Reativar na vitrine'}
                        </button>

                        <div style={{ display: 'flex', gap: '0.45rem' }}>
                          <button
                            type="button"
                            onClick={() => iniciarEdicao(produto)}
                            style={{
                              flex: 1,
                              padding: '0.5rem 0.65rem',
                              borderRadius: '10px',
                              border: `1px solid ${TEMA.bordaForte}`,
                              backgroundColor: TEMA.cardInterno,
                              color: TEMA.destaqueDourado,
                              fontWeight: 600,
                              fontSize: '0.8rem',
                              cursor: 'pointer'
                            }}
                          >
                            Editar
                          </button>

                          <button
                            type="button"
                            onClick={() => excluirProduto(produto)}
                            disabled={processandoId === produto.id}
                            style={{
                              flex: 1,
                              padding: '0.5rem 0.65rem',
                              borderRadius: '10px',
                              border: `1px solid ${TEMA.perigoBorda}`,
                              backgroundColor: TEMA.perigoFundo,
                              color: TEMA.perigoTexto,
                              fontWeight: 600,
                              fontSize: '0.8rem',
                              cursor: processandoId === produto.id ? 'wait' : 'pointer'
                            }}
                          >
                            {processandoId === produto.id ? '...' : 'Excluir'}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <section
          style={{
            backgroundColor: TEMA.card,
            backdropFilter: 'blur(10px)',
            border: `1px solid ${TEMA.borda}`,
            borderRadius: '18px',
            padding: ehMobile ? '1rem' : '1.5rem 1.75rem',
            marginBottom: ehMobile ? '1.25rem' : '2rem',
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
                    <div style={{ fontWeight: 600, color: TEMA.textoPrincipal }}>
                      {item.nome}{' '}
                      {item.tamanho && (
                        <span style={{ color: TEMA.destaqueDourado, fontSize: '0.85rem' }}>
                          (Tam: {item.tamanho})
                        </span>
                      )}
                    </div>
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

              <form
                onSubmit={aplicarCupom}
                style={{
                  display: 'flex',
                  gap: '0.6rem',
                  flexWrap: 'wrap',
                  marginTop: '1.1rem',
                  alignItems: 'center'
                }}
              >
                <input
                  type="text"
                  value={cupomInput}
                  onChange={(e) => setCupomInput(e.target.value)}
                  placeholder="Cupom de desconto (ex: REVESTE10)"
                  style={{ ...estiloInput, flex: 1, minWidth: '180px' }}
                />
                <button
                  type="submit"
                  style={{
                    padding: '0.68rem 1rem',
                    borderRadius: '10px',
                    border: `1px solid ${TEMA.bordaForte}`,
                    backgroundColor: TEMA.cardInterno,
                    color: TEMA.destaqueDourado,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Aplicar cupom
                </button>
                {cupomAplicado && (
                  <button
                    type="button"
                    onClick={() => setCupomAplicado(null)}
                    style={{
                      padding: '0.68rem 0.85rem',
                      borderRadius: '10px',
                      border: `1px solid ${TEMA.perigoBorda}`,
                      backgroundColor: TEMA.perigoFundo,
                      color: TEMA.perigoTexto,
                      fontSize: '0.82rem',
                      cursor: 'pointer'
                    }}
                  >
                    Remover {cupomAplicado.codigo}
                  </button>
                )}
              </form>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.75rem',
                  marginTop: '1.1rem',
                  paddingTop: '1rem',
                  borderTop: `1px solid ${TEMA.borda}`
                }}
              >
                <select
                  value={tipoEntrega}
                  onChange={(e) => setTipoEntrega(e.target.value)}
                  aria-label="Tipo de recebimento"
                  style={{ ...estiloInput, flex: 1, minWidth: '170px', cursor: 'pointer' }}
                >
                  <option value="Retirar no local">Retirar no local</option>
                  <option value="Entrega">Solicitar entrega</option>
                </select>

                <select
                  value={formaPagamento}
                  onChange={(e) => setFormaPagamento(e.target.value)}
                  aria-label="Forma de pagamento"
                  style={{ ...estiloInput, flex: 1, minWidth: '160px', cursor: 'pointer' }}
                >
                  <option value="Pix">Pagamento via Pix</option>
                  <option value="Cartão">Pagamento no Cartão</option>
                  <option value="Dinheiro">Pagamento em Dinheiro</option>
                </select>

                {tipoEntrega === 'Entrega' && (
                  <input
                    type="text"
                    value={enderecoEntrega}
                    onChange={(e) => setEnderecoEntrega(e.target.value)}
                    placeholder="Informe seu bairro ou endereço para entrega"
                    style={{ ...estiloInput, flex: 2, minWidth: '220px' }}
                  />
                )}
              </div>

              {cupomAplicado && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: '1rem',
                    fontSize: '0.95rem',
                    color: '#4ade80'
                  }}
                >
                  <span>
                    Desconto ({cupomAplicado.codigo} · -{cupomAplicado.percentual}%)
                  </span>
                  <span>-{formatarMoeda(valorDesconto)}</span>
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '1rem',
                  fontSize: '1.22rem',
                  color: TEMA.textoPrincipal
                }}
              >
                <span>Total do pedido</span>
                <strong style={{ color: TEMA.destaqueDourado }}>{formatarMoeda(totalFinal)}</strong>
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

        <footer
          style={{
            backgroundColor: TEMA.card,
            backdropFilter: 'blur(10px)',
            border: `1px solid ${TEMA.borda}`,
            borderRadius: '18px',
            padding: ehMobile ? '1rem' : '1.5rem 1.75rem',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '1.25rem',
            fontSize: '0.88rem',
            color: TEMA.textoSecundario
          }}
        >
          <div>
            <strong style={{ color: TEMA.destaqueDourado, display: 'block', marginBottom: '0.35rem' }}>
              {NOME_LOJA}
            </strong>
            <div>{LOCAL_RETIRADA}</div>
            <div>Atendimento: {HORARIO_ATENDIMENTO}</div>
          </div>

          <div>
            <strong style={{ color: TEMA.textoPrincipal, display: 'block', marginBottom: '0.35rem' }}>
              Como funciona o garimpo
            </strong>
            <div>• Peças únicas — reserva garantida após confirmação no WhatsApp.</div>
            
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <strong style={{ color: TEMA.textoPrincipal }}>Atendimento</strong>
            <span>Instagram: {INSTAGRAM_LOJA}</span>
            <a
              href={`https://wa.me/${TELEFONE_VENDEDOR}?text=${encodeURIComponent(`Olá! Vim pelo site ${NOME_LOJA} e gostaria de tirar uma dúvida.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: TEMA.destaqueDourado,
                fontWeight: 700,
                textDecoration: 'none'
              }}
            >
              Chamar direto no WhatsApp →
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
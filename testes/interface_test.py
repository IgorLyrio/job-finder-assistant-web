"""
Testes de interface (navegador real, Supabase simulado).

Percorre o caminho de um candidato novo: página inicial, cadastro com
validação de senha, ativação por código, perfil, famílias, vagas,
candidaturas e planos "em breve".

Como rodar (na pasta do projeto):
    python3 testes/interface_test.py
"""

import functools
import http.server
import pathlib
import threading

from playwright.sync_api import expect, sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PORTA = 8765
ENDERECO = f"http://localhost:{PORTA}"
CAPTURAS = pathlib.Path("/tmp/capturas")
CAPTURAS.mkdir(exist_ok=True)

SUPABASE_SIMULADO = (RAIZ / "testes" / "supabase-simulado.js").read_text(encoding="utf-8")
CONFIGURACAO_DE_TESTE = """
export const CONFIGURACAO = { supabaseUrl: "https://teste.supabase.co", supabaseChaveAnonima: "teste" };
"""

aprovados = 0
falhas = 0


def teste(nome):
    def decorador(funcao):
        @functools.wraps(funcao)
        def executar(*argumentos):
            global aprovados, falhas
            try:
                funcao(*argumentos)
                aprovados += 1
                print(f"  ✔ {nome}")
            except Exception as erro:  # noqa: BLE001
                falhas += 1
                print(f"  ✘ {nome}\n    {erro}")

        return executar

    return decorador


class ManipuladorSilencioso(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *argumentos):
        pass


def iniciar_servidor():
    manipulador = functools.partial(ManipuladorSilencioso, directory=str(RAIZ))
    servidor = http.server.ThreadingHTTPServer(("localhost", PORTA), manipulador)
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    return servidor


def preparar_pagina(navegador, erros):
    pagina = navegador.new_page(viewport={"width": 1280, "height": 900})
    pagina.route(
        "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
        lambda rota: rota.fulfill(body=SUPABASE_SIMULADO, content_type="application/javascript"),
    )
    pagina.route(
        "**/js/config.js",
        lambda rota: rota.fulfill(body=CONFIGURACAO_DE_TESTE, content_type="application/javascript"),
    )
    pagina.on("pageerror", lambda erro: erros.append(str(erro)))
    pagina.on("console", lambda msg: erros.append(msg.text) if msg.type == "error" else None)
    pagina.on("dialog", lambda dialogo: dialogo.accept())
    return pagina


def ultimo_aviso(pagina):
    return pagina.locator("#avisos .aviso").last


# ---------------------------------------------------------------------------
# Testes
# ---------------------------------------------------------------------------


@teste("página inicial mostra planos pagos como 'em breve' e os direitos autorais")
def pagina_inicial(pagina):
    pagina.goto(f"{ENDERECO}/index.html")
    expect(pagina.locator(".plano.em-breve")).to_have_count(2)
    expect(pagina.locator(".plano.em-breve button")).to_have_text(["Em breve", "Em breve"])
    expect(pagina.locator(".faixa-de-direitos")).to_contain_text("© 2026 Igor Lyrio de Vasconcelos Filho")
    expect(pagina.locator(".caixa-de-direitos")).to_contain_text("Lei nº 9.610/1998")
    pagina.screenshot(path=str(CAPTURAS / "1-inicio.png"), full_page=True)


@teste("topo da página inicial leva ao cadastro e ao login")
def topo_da_pagina_inicial(pagina):
    pagina.goto(f"{ENDERECO}/index.html")
    menu = pagina.locator("#menu-principal")
    expect(menu.get_by_role("link", name="Entrar")).to_have_attribute("href", "entrar.html")
    expect(menu.get_by_role("link", name="Criar conta")).to_be_visible()
    expect(pagina.locator(".grade-de-recursos .recurso")).to_have_count(6)
    expect(pagina.locator(".lista-de-duvidas details")).to_have_count(5)

    menu.get_by_role("link", name="Criar conta").click()
    pagina.wait_for_url("**/entrar.html?tela=cadastrar")
    expect(pagina.locator("#tela-cadastrar")).to_be_visible()


@teste("cadastro recusa senha fraca e confirmação diferente")
def cadastro_validacoes(pagina):
    pagina.goto(f"{ENDERECO}/entrar.html?tela=cadastrar")
    tela = pagina.locator("#tela-cadastrar")
    tela.locator("input[name=email]").fill("novo@exemplo.com")
    tela.locator("input[name=senha]").fill("curta")
    expect(pagina.locator("#dica-da-senha")).to_contain_text("Falta: pelo menos 8 caracteres, números")
    tela.locator("input[name=confirmacao]").fill("curta")
    tela.locator("input[name=aceite]").check()
    tela.locator("button[type=submit]").click()
    expect(ultimo_aviso(pagina)).to_contain_text("A senha precisa ter")

    tela.locator("input[name=senha]").fill("senhaForte1")
    tela.locator("input[name=confirmacao]").fill("senhaForte2")
    tela.locator("button[type=submit]").click()
    expect(ultimo_aviso(pagina)).to_contain_text("confirmação da senha não confere")


@teste("cadastro envia código e ativação aceita só o código certo")
def cadastro_e_ativacao(pagina):
    tela = pagina.locator("#tela-cadastrar")
    tela.locator("input[name=confirmacao]").fill("senhaForte1")
    tela.locator("button[type=submit]").click()

    ativar = pagina.locator("#tela-ativar")
    expect(ativar).to_be_visible()
    expect(ativar.locator("input[name=email]")).to_have_value("novo@exemplo.com")
    pagina.screenshot(path=str(CAPTURAS / "2-ativar.png"))

    ativar.locator("input[name=codigo]").fill("000000")
    ativar.locator("button[type=submit]").click()
    expect(ultimo_aviso(pagina)).to_contain_text("Código inválido")

    ativar.locator("input[name=codigo]").fill("123456")
    ativar.locator("button[type=submit]").click()
    pagina.wait_for_url("**/painel.html")


@teste("painel abre no perfil, com pergunta-guia, instruções e vagas bloqueadas")
def painel_inicial(pagina):
    expect(pagina.locator(".cabecalho-do-passo h1")).to_have_text("Perfil verdadeiro")
    expect(pagina.locator(".pergunta-guia")).to_contain_text("ex-chefes")
    expect(pagina.locator(".instrucoes li")).to_have_count(4)
    expect(pagina.locator('.menu-de-passos a[href="#vagas"] .cadeado')).to_be_visible()
    expect(pagina.locator(".secao-do-perfil")).to_have_count(13)
    expect(pagina.locator(".secao-do-perfil").first.locator(".ajuda").first).to_contain_text(
        "O nome como deve aparecer no currículo"
    )
    pagina.screenshot(path=str(CAPTURAS / "3-painel-perfil.png"), full_page=True)


@teste("seção obrigatória não salva vazia e destaca os campos")
def obrigatorios(pagina):
    identidade = pagina.locator(".secao-do-perfil").nth(0)
    identidade.locator("button[type=submit]").click()
    expect(ultimo_aviso(pagina)).to_contain_text("Preencha: Nome profissional")
    expect(identidade.locator(".campo.com-erro")).to_have_count(3)


@teste("preenche identidade, contato e experiência e libera a busca")
def preencher_perfil(pagina):
    identidade = pagina.locator(".secao-do-perfil").nth(0)
    identidade.locator('[data-campo="nome"] input').fill("Novo Candidato")
    identidade.get_by_role("button", name="+ Adicionar área").click()
    identidade.locator('[data-campo="area"] input').fill("Atendimento")
    identidade.locator('[data-campo="cargos"] input').fill("Analista de atendimento")
    identidade.locator('[data-campo="modalidades"] input[value=remoto]').check()
    identidade.locator("button[type=submit]").last.click()
    expect(ultimo_aviso(pagina)).to_contain_text('Seção "Identidade profissional" salva')

    contato = pagina.locator(".secao-do-perfil").nth(1)
    contato.locator("summary").click()
    expect(contato.locator('[data-campo="contato.email"] input')).to_have_value("novo@exemplo.com")
    contato.locator('[data-campo="contato.cidade"] input').fill("Belo Horizonte")
    contato.locator("button[type=submit]").click()

    experiencias = pagina.locator(".secao-do-perfil").nth(2)
    experiencias.locator("summary").click()
    experiencias.get_by_role("button", name="+ Adicionar cargo").click()
    experiencias.locator('[data-campo="empresa"] input').fill("Empresa Exemplo")
    experiencias.locator('[data-campo="cargo"] input').fill("Agente de atendimento")
    experiencias.locator('[data-campo="responsabilidades"] textarea').fill("Atendia por chat\nRegistrava no CRM")
    experiencias.get_by_role("button", name="+ Adicionar resultado").click()
    experiencias.locator('[data-campo="resultados"] [data-campo="texto"] input').fill("50 atendimentos por dia")
    experiencias.locator('[data-campo="marcacao"] select').select_option("medido")
    experiencias.locator("form > button[type=submit]").click()
    expect(ultimo_aviso(pagina)).to_contain_text('Seção "Experiência" salva')

    perfil = pagina.evaluate("window.__banco.perfis.find(p => p.nome === 'Novo Candidato')")
    assert perfil["perfil_completo"] is True, "perfil deveria estar completo"
    assert perfil["experiencias"][0]["resultados"][0]["marcacao"] == "medido"
    assert perfil["contato"]["email"] == "novo@exemplo.com", "o e-mail não pode se perder ao salvar a cidade"
    expect(pagina.locator('.menu-de-passos a[href="#vagas"] .cadeado')).to_have_count(0)


@teste("baixa o profile_truth.md gerado do perfil")
def baixar_profile_truth(pagina):
    with pagina.expect_download() as download:
        pagina.locator("#baixar-profile-truth").click()
    conteudo = pathlib.Path(download.value.path()).read_text(encoding="utf-8")
    assert "# profile_truth.md — Novo Candidato" in conteudo
    assert "50 atendimentos por dia [medido]" in conteudo


@teste("cria até 3 famílias e bloqueia a quarta")
def familias(pagina):
    pagina.goto(f"{ENDERECO}/painel.html#familias")
    expect(pagina.locator(".cabecalho-do-passo h1")).to_have_text("Famílias de vagas")

    for nome in ["Atendimento", "Administrativo", "Suporte"]:
        pagina.locator("#nova-familia").click()
        editor = pagina.locator(".editor-de-familia")
        editor.locator('[data-campo="nome"] input').fill(nome)
        editor.locator('[data-campo="termos_de_busca"] textarea').fill(f"Analista de {nome.lower()}")
        editor.locator("button[type=submit]").click()
        expect(pagina.locator(".familia h3", has_text=nome)).to_be_visible()

    expect(pagina.locator("#nova-familia")).to_be_disabled()
    expect(pagina.locator(".cabecalho-da-lista")).to_contain_text("3 de 3")
    pagina.screenshot(path=str(CAPTURAS / "4-familias.png"), full_page=True)


@teste("mostra a vaga entregue com nota, lacunas, link, descrição e links de busca")
def vagas(pagina):
    pagina.evaluate(
        """() => {
          const banco = window.__banco;
          const usuario = banco.sessao.user.id;
          const familia = banco.familias.find(f => f.usuario_id === usuario && f.nome === 'Atendimento');
          banco.vagas.push({ id: 'v1', fonte: 'gupy', titulo: 'Analista de Atendimento Jr', empresa: 'Empresa Boa',
            local: 'Remoto', modalidade: 'remoto', url: 'https://exemplo.com/vaga/1',
            descricao: 'Atendimento por chat e e-mail. Desejável Zendesk.' });
          banco.entregas.push({ id: 'e1', usuario_id: usuario, familia_id: familia.id, vaga_id: 'v1', pontuacao: 72,
            metodo: 'palavras_chave', cobertura_forte: [{ requisito: 'Atendimento por chat', evidencia: 'Agente de atendimento' }],
            cobertura_parcial: [], lacunas: ['Zendesk'], resumo: 'Compatibilidade estimada de 72%.',
            entregue_em: new Date().toISOString() });
        }"""
    )
    pagina.goto(f"{ENDERECO}/painel.html#vagas")

    vaga = pagina.locator(".vaga").first
    expect(vaga.locator("h4")).to_have_text("Analista de Atendimento Jr")
    expect(vaga.locator(".nota")).to_have_text("72%")
    expect(vaga.locator(".metodo")).to_contain_text("Palavras-chave (sem IA)")
    expect(vaga.locator(".cobertura")).to_contain_text("Zendesk")
    expect(vaga.get_by_role("link", name="Abrir vaga e me candidatar")).to_have_attribute(
        "href", "https://exemplo.com/vaga/1"
    )
    vaga.locator(".descricao-da-vaga summary").click()
    expect(vaga.locator(".descricao-da-vaga p")).to_contain_text("Desejável Zendesk")

    links = pagina.locator(".links-de-busca").first
    links.locator("summary").click()
    expect(links.locator("a").first).to_have_attribute("href", "https://www.linkedin.com/jobs/search/?keywords=Analista+de+atendimento&location=Brasil&f_TPR=r86400&f_WT=2")
    expect(pagina.locator(".familia-de-vagas").first.locator(".contador")).to_have_text("1 de 3 envios hoje")
    pagina.screenshot(path=str(CAPTURAS / "5-vagas.png"), full_page=True)


@teste("'Buscar agora' chama a função do servidor")
def buscar_agora(pagina):
    pagina.locator("#buscar-agora").click()
    expect(ultimo_aviso(pagina)).to_contain_text("Nenhuma vaga nova")
    assert pagina.evaluate("window.__banco.chamadasDaFuncao") == 1


@teste("salva a vaga em candidaturas e atualiza o status")
def candidaturas(pagina):
    pagina.locator(".vaga").first.get_by_role("button", name="Salvar em candidaturas").click()
    expect(ultimo_aviso(pagina)).to_contain_text("Vaga salva")

    pagina.goto(f"{ENDERECO}/painel.html#candidaturas")
    cartao = pagina.locator(".candidatura").first
    expect(cartao.locator("h4")).to_have_text("Analista de Atendimento Jr")
    cartao.locator("select[name=status]").select_option("candidatei")
    cartao.locator("input[name=proximo_passo]").fill("Teste on-line até sexta")
    cartao.get_by_role("button", name="Salvar").click()
    expect(ultimo_aviso(pagina)).to_contain_text("Candidatura atualizada")

    salva = pagina.evaluate("window.__banco.candidaturas[0]")
    assert salva["status"] == "candidatei"
    assert salva["proximo_passo"] == "Teste on-line até sexta"
    pagina.screenshot(path=str(CAPTURAS / "6-candidaturas.png"), full_page=True)


@teste("planos pagos respondem 'em breve' ao clicar")
def planos(pagina):
    pagina.goto(f"{ENDERECO}/painel.html#planos")
    expect(pagina.locator(".plano")).to_have_count(3)
    expect(pagina.locator(".plano.atual h3")).to_have_text("Gratuito")
    pagina.locator('[data-plano="essencial"]').click(force=True)
    expect(ultimo_aviso(pagina)).to_contain_text("disponível em breve")
    pagina.screenshot(path=str(CAPTURAS / "7-planos.png"), full_page=True)


@teste("sair da conta volta para a tela de entrada")
def sair(pagina):
    pagina.goto(f"{ENDERECO}/painel.html#conta")
    pagina.locator("#sair").click()
    pagina.wait_for_url("**/entrar.html")
    pagina.goto(f"{ENDERECO}/painel.html")
    pagina.wait_for_url("**/entrar.html")


@teste("conta não ativada é levada para a tela do código")
def conta_nao_ativada(pagina):
    pagina.evaluate(
        """() => { window.__banco.usuarios.push({ id: 'u9', email: 'pendente@exemplo.com', senha: 'senha1234', ativo: false });
                   sessionStorage.setItem('banco-simulado', JSON.stringify(window.__banco)); }"""
    )
    pagina.reload()
    tela = pagina.locator("#tela-entrar")
    tela.locator("input[name=email]").fill("pendente@exemplo.com")
    tela.locator("input[name=senha]").fill("senha1234")
    tela.locator("button[type=submit]").click()
    expect(pagina.locator("#tela-ativar")).to_be_visible()
    expect(ultimo_aviso(pagina)).to_contain_text("ainda não foi ativada")


@teste("no celular, o menu abre pelo botão e mostra o cadastro")
def menu_do_celular(pagina):
    menu = pagina.locator("#menu-principal")
    expect(menu).to_be_hidden()
    pagina.locator(".botao-do-menu").click()
    expect(menu.get_by_role("link", name="Criar conta")).to_be_visible()
    pagina.screenshot(path=str(CAPTURAS / "9-celular-menu.png"))


def main():
    servidor = iniciar_servidor()
    erros = []

    print("Interface")
    with sync_playwright() as playwright:
        navegador = playwright.chromium.launch()
        pagina = preparar_pagina(navegador, erros)

        for passo in [
            pagina_inicial,
            topo_da_pagina_inicial,
            cadastro_validacoes,
            cadastro_e_ativacao,
            painel_inicial,
            obrigatorios,
            preencher_perfil,
            baixar_profile_truth,
            familias,
            vagas,
            buscar_agora,
            candidaturas,
            planos,
            sair,
            conta_nao_ativada,
        ]:
            passo(pagina)

        # Celular: o painel deve continuar utilizável.
        celular = preparar_pagina(navegador, erros)
        celular.set_viewport_size({"width": 390, "height": 844})
        celular.goto(f"{ENDERECO}/index.html")
        celular.screenshot(path=str(CAPTURAS / "8-celular-inicio.png"), full_page=True)
        menu_do_celular(celular)

        navegador.close()

    servidor.shutdown()

    erros_relevantes = [erro for erro in erros if "favicon" not in erro]
    if erros_relevantes:
        print("\nErros no console do navegador:")
        for erro in erros_relevantes:
            print(f"  - {erro}")

    print(f"\n{aprovados} testes aprovados, {falhas} falharam.")
    raise SystemExit(1 if falhas or erros_relevantes else 0)


if __name__ == "__main__":
    main()

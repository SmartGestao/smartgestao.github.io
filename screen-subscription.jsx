
async function subscriptionErrorMessage(ex) {
  try {
    const response = ex?.context;

    if (response && typeof response.clone === "function") {
      const body = await response.clone().json();

      if (body?.details) {
        return `${body.error || "Falha na assinatura"}: ${body.details}`;
      }

      if (body?.error) return body.error;
    }
  } catch (_) {}

  return ex?.message || "Não foi possível processar a assinatura.";
}

function SubscriptionScreen({ ctx }) {
  const [status, setStatus] = useState(null);
  const [provider, setProvider] = useState(null);
  const [nextDueDate, setNextDueDate] = useState(null);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(true);
  const [exempt, setExempt] = useState(false);
  const [plan, setPlan] = useState("monthly");
  const [processing, setProcessing] = useState(false);

  const carregar = async () => {
    if (!ctx.company?.id) return;

    setErro("");
    setLoading(true);

    try {
      const { data, error } = await sb.functions.invoke(
        "mercadopago-assinaturas",
        {
          body: {
            action: "status",
            company_id: ctx.company.id
          }
        }
      );

      if (error) throw error;

      setExempt(data?.exempt === true);
      setStatus(data?.has_subscription ? data.status : "none");
      setProvider(data?.provider || null);
      setNextDueDate(data?.next_due_date || null);

      if (data?.plan_interval) {
        setPlan(data.plan_interval);
      }
    } catch (ex) {
      setErro(await subscriptionErrorMessage(ex));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!ctx.real || !ctx.company?.id) {
      setLoading(false);
      return;
    }

    carregar();
  }, []);

  const contratar = async (planInterval) => {
    if (processing || loading || exempt || status === "active") {
      return;
    }

    setErro("");
    setProcessing(true);

    try {
      const { data, error } = await sb.functions.invoke(
        "mercadopago-assinaturas",
        {
          body: {
            action: "create",
            company_id: ctx.company.id,
            plan_interval: planInterval
          }
        }
      );

      if (error) throw error;

      if (data?.exempt) {
        setExempt(true);
        setStatus("active");
        return;
      }

      if (data?.active) {
        setStatus("active");
        setErro(
          data.message ||
          "Esta empresa já possui uma assinatura ativa."
        );
        return;
      }

      if (!data?.success || !data?.checkout_url) {
        throw new Error(
          data?.error ||
          "O Mercado Pago não retornou o link de pagamento."
        );
      }

      window.location.href = data.checkout_url;
    } catch (ex) {
      setErro(await subscriptionErrorMessage(ex));
    } finally {
      setProcessing(false);
    }
  };

  const statusLabel = {
    none: "Ainda não contratado",
    pending: "Aguardando pagamento",
    active: "Assinatura ativa",
    past_due: "Pagamento em atraso",
    cancelled: "Assinatura cancelada",
    inactive: "Inativa"
  };

  const formatDate = (date) => {
    if (!date) return null;

    const parsed = new Date(`${date}T00:00:00`);

    if (Number.isNaN(parsed.getTime())) return null;

    return parsed.toLocaleDateString("pt-BR");
  };

  if (!ctx.real) {
    return (
      <div className="box">
        <h2>Assinatura SmartGestão</h2>
        <p className="mut">
          A contratação fica disponível após entrar em uma conta de empresa.
        </p>
      </div>
    );
  }

  return (
    <div className="subscription-page">
      <div className="sub-heading">
        <div>
          <span className="workspace-overline">PLANO E COBRANÇA</span>
          <h1>Assinatura</h1>
          <p className="mut">
            Escolha o plano ideal para sua assistência técnica.
          </p>
        </div>
      </div>

      {!exempt && (
        <div className="sub-plan card">
          <div className="sub-plan-top">
            <div>
              <span className="sub-kicker">SMARTGESTÃO</span>
              <h2>Plano Completo</h2>
              <p>
                Gestão de clientes, ordens de serviço, equipamentos,
                estoque, garantias e financeiro em um só lugar.
              </p>
            </div>
          </div>

          <div className="sub-includes">
            <span>✓ Acesso aos módulos</span>
            <span>✓ Dados separados por empresa</span>
            <span>✓ Atualizações da plataforma</span>
            <span>✓ Gestão de ordens de serviço</span>
            <span>✓ Controle financeiro e estoque</span>
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "14px",
            marginTop: "22px"
          }}>
            <button
              type="button"
              className="card"
              onClick={() => setPlan("monthly")}
              disabled={loading || processing || status === "active"}
              style={{
                textAlign: "left",
                cursor: "pointer",
                border: plan === "monthly"
                  ? "2px solid #287a55"
                  : "1px solid #e1e6e9",
                background: plan === "monthly" ? "#f3faf5" : "#fff",
                color: "#293b49",
                padding: "18px"
              }}
            >
              <strong>Plano mensal</strong>
              <div style={{
                fontSize: "25px",
                fontWeight: 800,
                marginTop: "8px"
              }}>
                R$ 59,90
              </div>
              <span className="mut">Cobrança a cada mês</span>
              <div style={{
                marginTop: "12px",
                fontSize: "12px",
                fontWeight: 700,
                color: "#287a55"
              }}>
                {plan === "monthly" ? "✓ Selecionado" : "Selecionar plano"}
              </div>
            </button>

            <button
              type="button"
              className="card"
              onClick={() => setPlan("yearly")}
              disabled={loading || processing || status === "active"}
              style={{
                textAlign: "left",
                cursor: "pointer",
                border: plan === "yearly"
                  ? "2px solid #287a55"
                  : "1px solid #e1e6e9",
                background: plan === "yearly" ? "#f3faf5" : "#fff",
                color: "#293b49",
                padding: "18px"
              }}
            >
              <strong>Plano anual</strong>
              <div style={{
                fontSize: "25px",
                fontWeight: 800,
                marginTop: "8px"
              }}>
                R$ 599,00
              </div>
              <span className="mut">Cobrança a cada 12 meses</span>
              <div style={{
                marginTop: "5px",
                fontSize: "12px",
                color: "#287a55",
                fontWeight: 700
              }}>
                Economia de R$ 119,80 por ano
              </div>
              <div style={{
                marginTop: "7px",
                fontSize: "12px",
                fontWeight: 700,
                color: "#287a55"
              }}>
                {plan === "yearly" ? "✓ Selecionado" : "Selecionar plano"}
              </div>
            </button>
          </div>

          <p className="sub-note" style={{ marginTop: "15px" }}>
            Pagamento recorrente processado pelo Mercado Pago.
            A contratação será concluída no ambiente seguro de pagamento.
          </p>

          {!loading && status !== "active" && (
            <button
              type="button"
              className="btn g"
              onClick={() => contratar(plan)}
              disabled={processing}
              style={{
                width: "100%",
                marginTop: "18px",
                opacity: processing ? 0.7 : 1
              }}
            >
              {processing
                ? "Preparando contratação..."
                : `Contratar plano ${plan === "monthly" ? "mensal" : "anual"}`}
            </button>
          )}
        </div>
      )}

      <div className="card sub-status-card">
        <h3>
          {exempt
            ? "Acesso administrativo"
            : "Situação da assinatura"}
        </h3>

        {loading ? (
          <p className="mut">Consultando...</p>
        ) : exempt ? (
          <div className="ok">
            <b>Acesso administrativo gratuito e permanente</b>
            <p>
              Esta empresa possui isenção de cobrança e acesso
              liberado a todos os módulos do SmartGestão.
            </p>
          </div>
        ) : (
          <>
            <p>
              <span
                className={
                  "sub-status-dot " +
                  (status === "active"
                    ? "active"
                    : status === "pending"
                    ? "pending"
                    : "")
                }
              ></span>

              <b>
                {statusLabel[status] || "Não identificada"}
              </b>
            </p>

            {provider && (
              <p className="mut">
                Provedor: {
                  provider === "mercadopago"
                    ? "Mercado Pago"
                    : provider === "asaas"
                    ? "Asaas"
                    : provider
                }
              </p>
            )}

            {nextDueDate && (
              <p className="mut">
                Próximo vencimento: {formatDate(nextDueDate)}
              </p>
            )}

            {status === "active" && (
              <p className="ok">
                Sua assinatura está ativa.
              </p>
            )}

            {status === "pending" && (
              <p className="mut">
                Existe uma contratação aguardando conclusão.
                Selecione o mesmo plano para continuar o checkout.
              </p>
            )}

            {status === "past_due" && (
              <p className="err">
                Existe um pagamento em atraso. Verifique sua assinatura.
              </p>
            )}

            {status === "cancelled" && (
              <p className="mut">
                Esta assinatura foi cancelada.
              </p>
            )}

            {status === "none" && (
              <p className="mut">
                Nenhuma assinatura foi encontrada para esta empresa.
              </p>
            )}
          </>
        )}

        {erro && (
          <div className="err" role="alert">
            {erro}
          </div>
        )}

        {!loading && !exempt && (
          <button
            className="btn g"
            onClick={carregar}
            disabled={loading || processing}
          >
            Atualizar situação
          </button>
        )}
      </div>
    </div>
  );
}

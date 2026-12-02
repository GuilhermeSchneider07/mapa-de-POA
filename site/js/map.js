
const map = L.map("map").setView(
    [-30.0346, -51.2177],
    12
);

// Mapa-base
const baseMap = L.tileLayer(
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }
).addTo(map);


// Armazena as respostas dos quizzes durante a sessão.
// A chave identifica o ponto e o valor é o índice da alternativa escolhida.
const respostasQuizzes = new Map();

let quizInstanceCounter = 0;


// Estilo dos bairros
function neighborhoodStyle() {
    return {
        color: "#245b85",
        weight: 1,
        fillColor: "#5b9bd5",
        fillOpacity: 0.08
    };
}


// Obter nome do bairro
function getNeighborhoodName(properties = {}) {
    const field = Object.keys(properties).find(
        key => key.toLowerCase() === "bairro"
    );

    return field
        ? properties[field]
        : "Bairro sem identificação";
}


// Carregar camada de bairros
async function loadNeighborhoods() {
    const response = await fetch("data/bairros.geojson");

    if (!response.ok) {
        throw new Error("Não foi possível carregar os bairros.");
    }

    const data = await response.json();

    return L.geoJSON(data, {
        style: neighborhoodStyle,

        onEachFeature: function(feature, layer) {
            const name = getNeighborhoodName(
                feature.properties || {}
            );

            layer.bindPopup(name);

            layer.on("mouseover", function() {
                layer.setStyle({
                    weight: 3,
                    fillOpacity: 0.30
                });

                layer.bringToFront();
            });

            layer.on("mouseout", function() {
                layer.setStyle(neighborhoodStyle());
            });
        }
    });
}


// Criar descrição do ponto
function createDescription(descricao) {
    const element = document.createElement("p");

    element.textContent = descricao;

    return element;
}


// Criar galeria de imagens
function createGallery(nome, imagens) {
    if (!imagens || imagens.length === 0) {
        return null;
    }

    const galeria = document.createElement("div");
    galeria.className = "popup-gallery";

    const imagem = document.createElement("img");
    imagem.className = "popup-image";
    imagem.alt = nome;

    const controles = document.createElement("div");
    controles.className = "gallery-controls";

    const anterior = document.createElement("button");
    anterior.textContent = "Anterior";
    anterior.type = "button";

    const contador = document.createElement("span");

    const proxima = document.createElement("button");
    proxima.textContent = "Próxima";
    proxima.type = "button";

    let indiceAtual = 0;

    function atualizarImagem() {
        contador.textContent =
            `${indiceAtual + 1} / ${imagens.length}`;

        anterior.disabled = indiceAtual === 0;
        proxima.disabled = indiceAtual === imagens.length - 1;

        imagem.onload = function() {
            console.log("Imagem carregada:", imagem.src);
        };

        imagem.onerror = function() {
            console.error(
                "Erro ao carregar imagem:",
                imagem.src
            );
        };

        imagem.src = imagens[indiceAtual];
    }

    anterior.addEventListener("click", function() {
        if (indiceAtual > 0) {
            indiceAtual--;
            atualizarImagem();
        }
    });

    proxima.addEventListener("click", function() {
        if (indiceAtual < imagens.length - 1) {
            indiceAtual++;
            atualizarImagem();
        }
    });

    controles.append(anterior, contador, proxima);
    galeria.append(imagem, controles);

    atualizarImagem();

    return galeria;
}


// Criar o conteúdo histórico do ponto
function createHistoricalContent(
    nome,
    descricao,
    imagens
) {
    const content = document.createElement("div");
    content.className = "historical-content";

    const titulo = document.createElement("h4");
    titulo.textContent = "Sobre o local";

    content.appendChild(titulo);

    content.appendChild(
        createDescription(descricao)
    );

    const galeria = createGallery(nome, imagens);

    if (galeria) {
        content.appendChild(galeria);
    }

    return content;
}


// Criar o quiz
function createQuiz(
    quiz,
    quizKey,
    historicalContent
) {
    const container = document.createElement("div");
    container.className = "popup-quiz";

    const titulo = document.createElement("h4");
    titulo.textContent = "Quiz histórico";

    const pergunta = document.createElement("p");
    pergunta.className = "quiz-question";
    pergunta.textContent = quiz.pergunta;

    const opcoesContainer = document.createElement("div");
    opcoesContainer.className = "quiz-options";

    const resultado = document.createElement("p");
    resultado.className = "quiz-result";

    const explicacao = document.createElement("p");
    explicacao.className = "quiz-explanation";

    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = "Confirmar resposta";
    botao.disabled = true;

    const respostasAnteriores = respostasQuizzes.get(quizKey);

    const radioName = `quiz-${++quizInstanceCounter}`;

    let respostaSelecionada = null;

    quiz.opcoes.forEach(function(opcao, index) {
        const label = document.createElement("label");
        label.className = "quiz-option";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = radioName;
        radio.value = index;

        const texto = document.createElement("span");
        texto.textContent = opcao;

        radio.addEventListener("change", function() {
            respostaSelecionada = index;
            botao.disabled = false;
        });

        label.append(radio, texto);
        opcoesContainer.appendChild(label);
    });

    container.append(
        titulo,
        pergunta,
        opcoesContainer,
        botao,
        resultado,
        explicacao
    );

    function mostrarResultado(resposta) {
        const acertou =
            resposta === Number(quiz.resposta);

        // Bloqueia todas as alternativas.
        opcoesContainer
            .querySelectorAll("input")
            .forEach(function(radio) {
                radio.disabled = true;
                radio.checked =
                    Number(radio.value) === resposta;
            });

        botao.disabled = true;
        botao.textContent = "Resposta enviada";

        resultado.textContent = acertou
            ? "Parabéns! Você acertou."
            : "Resposta incorreta.";

        resultado.classList.toggle(
            "quiz-correct",
            acertou
        );

        resultado.classList.toggle(
            "quiz-incorrect",
            !acertou
        );

        explicacao.textContent =
            quiz.explicacao || "";

        // Libera o conteúdo histórico somente após responder.
        historicalContent.hidden = false;
    }

    if (respostasAnteriores !== undefined) {
        // Se o ponto já foi respondido, recupera o resultado.
        mostrarResultado(respostasAnteriores);
    } else {
        historicalContent.hidden = true;

        botao.addEventListener("click", function() {
            if (respostaSelecionada === null) {
                return;
            }

            // Registra a tentativa antes de exibir o resultado.
            respostasQuizzes.set(
                quizKey,
                respostaSelecionada
            );

            mostrarResultado(respostaSelecionada);
        });
    }

    return container;
}

function getPointColor(categoria) {
    const cores = {
        "Museu": "#2563eb",
        "Monumento": "#16a34a",
        "Quilombo": "#dc2626",
        "Área": "#d97706"
    };

    return cores[categoria] || "#6b7280";
}

// Carregar camada de pontos de referência
async function loadPoints() {
    const response = await fetch("data/pontos.geojson");

    if (!response.ok) {
        throw new Error("Não foi possível carregar os pontos.");
    }

    const data = await response.json();

    return L.geoJSON(data, {
        pointToLayer: function(feature, latlng) {
            const categoria = feature.properties.categoria;
            const cor = getPointColor(categoria);

            return L.circleMarker(latlng, {
                radius: 7,
                color: cor,
                weight: 2,
                fillColor: cor,
                fillOpacity: 1
            });
        },

        onEachFeature: function(feature, layer) {
            const properties = feature.properties || {};

            const nome =
                properties.nome || "Sem identificação";

            const categoria =
                properties.categoria || "";

            const descricao =
                properties.descricao || "";

            const imagens =
                Array.isArray(properties.imagens)
                    ? properties.imagens
                    : [];

            const quiz = properties.quiz || null;

            // Identificador estável do ponto.
            const quizKey =
                feature.id ??
                properties.quizId ??
                nome;

            const popupContent =
                document.createElement("div");

            popupContent.className = "popup-content";

            // Título
            const titulo = document.createElement("strong");
            titulo.textContent = nome;

            popupContent.appendChild(titulo);

            // Categoria
            const categoriaElement =
                document.createElement("p");

            categoriaElement.textContent = categoria;

            popupContent.appendChild(categoriaElement);

            // Conteúdo histórico
            const historicalContent =
                createHistoricalContent(
                    nome,
                    descricao,
                    imagens
                );

            // Se o ponto possuir quiz, ele aparece primeiro.
            if (
                quiz &&
                Array.isArray(quiz.opcoes) &&
                quiz.opcoes.length > 0 &&
                Number.isInteger(Number(quiz.resposta)) &&
                Number(quiz.resposta) >= 0 &&
                Number(quiz.resposta) < quiz.opcoes.length
            ) {
                const quizElement = createQuiz(
                    quiz,
                    quizKey,
                    historicalContent
                );

                popupContent.appendChild(quizElement);
            } else {
                // Pontos sem quiz mostram o conteúdo normalmente.
                historicalContent.hidden = false;
            }

            popupContent.appendChild(historicalContent);

            layer.bindPopup(popupContent);
        }
    });
}


// Inicialização
async function initializeMap() {
    try {
        const neighborhoods = await loadNeighborhoods();
        neighborhoods.addTo(map);

        const points = await loadPoints();
        points.addTo(map);

        const overlays = {
            "Bairros": neighborhoods,
            "Pontos de referência": points
        };

        L.control.layers(
            {
                "OpenStreetMap": baseMap
            },
            overlays,
            {
                collapsed: false
            }
        ).addTo(map);

        if (neighborhoods.getLayers().length > 0) {
            map.fitBounds(neighborhoods.getBounds());
        }

    } catch (error) {
        console.error(
            "Erro ao inicializar o mapa:",
            error
        );

        alert(
            "Não foi possível carregar os dados geográficos."
        );
    }
}

initializeMap();

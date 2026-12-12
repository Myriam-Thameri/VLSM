# Calculateur VLSM

Application web permettant de préparer et de visualiser un plan de sous-réseaux IPv4 avec la méthode VLSM (*Variable Length Subnet Mask*).

## Fonctionnalités

- Calcul des sous-réseaux à partir d'un bloc IPv4 et des besoins en hôtes.
- Prise en compte d'une marge de croissance ; l'API permet également de déclarer des plages déjà réservées.
- Affichage des masques, adresses réseau, plages utilisables, adresses de broadcast, blocs libres et taux d'occupation.
- Simulateur pour tester l'ajout d'un segment sans renuméroter les sous-réseaux existants et pour localiser une adresse IP.
- Assistant IA local facultatif : il peut extraire les besoins d'une description et commenter un plan ou proposer un exemple de configuration réseau.

Le calcul des adresses est effectué par le backend Python. L'IA n'attribue pas les adresses et n'est pas nécessaire pour utiliser le calculateur de base. Les suggestions de configuration générées par l'IA sont des exemples à vérifier avant toute utilisation.

## Technologies

- **Frontend** : React et Vite.
- **Backend** : Python, FastAPI et un moteur de calcul VLSM IPv4.
- **Assistant IA** : Ollama et le modèle `qwen3.5:9b` par défaut.
- **Déploiement Docker** : frontend servi par nginx, qui transmet les requêtes API au backend.

## Prérequis

Pour le lancement en mode développement :

- Python 3.10 ou plus récent.
- Node.js 20 ou plus récent et npm.
- Pour les fonctions IA uniquement : [Ollama](https://ollama.com/) installé et le modèle configuré/téléchargé.

Pour le lancement avec Docker :

- Docker Desktop (Windows/macOS) ou Docker Engine avec Docker Compose.
- Une connexion Internet lors de la première construction de l'image : le modèle Ollama est téléchargé pendant cette étape.

## Lancer en développement sur son PC

Les commandes ci-dessous sont prévues pour **Windows PowerShell**, depuis le dossier racine du projet.

### 1. Démarrer l'API

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

L'API et sa documentation interactive sont alors accessibles à :

- API : <http://localhost:8000>
- Documentation FastAPI : <http://localhost:8000/docs>

Laissez cette fenêtre ouverte pendant l'utilisation de l'application.

> Si PowerShell bloque l'activation de l'environnement virtuel, vous pouvez autoriser les scripts uniquement dans la fenêtre courante avec `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`, puis relancer la commande d'activation.

### 2. Démarrer le frontend

Dans une **seconde** fenêtre PowerShell, depuis le dossier racine du projet :

```powershell
cd frontend
npm ci
npm run dev
```

Ouvrez l'adresse indiquée par Vite, généralement <http://localhost:5173>. Le serveur de développement transmet automatiquement les appels `/api` à l'API sur le port 8000.

### 3. Activer les fonctions IA (facultatif)

Installez et démarrez Ollama, puis téléchargez le modèle utilisé par défaut :

```powershell
ollama pull qwen3.5:9b
```

Ollama doit rester démarré pendant les appels IA. Si Ollama ne démarre pas automatiquement avec son application, lancez `ollama serve` dans une autre fenêtre PowerShell. Le calcul VLSM, lui, reste disponible même si Ollama n'est pas lancé.

Pour utiliser un autre modèle, téléchargez-le avec `ollama pull <nom-du-modele>`, puis dans la fenêtre PowerShell du backend, arrêtez Uvicorn avec `Ctrl+C`, définissez `OLLAMA_MODEL` et relancez le serveur. Par exemple :

```powershell
$env:OLLAMA_MODEL = "llama3.2"
uvicorn app.main:app --reload
```

Le modèle doit également être disponible dans Ollama sous ce nom.

## Lancer avec Docker Compose

Depuis le dossier racine du projet, avec Docker démarré :

```powershell
docker compose up --build
```

La première construction peut être longue et télécharger le modèle IA dans l'image. Une fois les services démarrés, ouvrez <http://localhost:8080>. Le frontend, l'API et Ollama tournent ensemble dans le conteneur ; aucun service Python, Node.js ou Ollama séparé n'est nécessaire sur le PC.

Pour arrêter l'application, utilisez `Ctrl+C`, puis :

```powershell
docker compose down
```

### Configuration Docker facultative

Le port hôte par défaut est `8080`. Vous pouvez le modifier pour une seule exécution :

```powershell
$env:APP_PORT = "9090"
docker compose up --build
```

L'application sera alors disponible sur <http://localhost:9090>. Pour modifier le modèle Ollama, définissez `OLLAMA_MODEL` avant la construction :

```powershell
$env:OLLAMA_MODEL = "qwen3.5:9b"
docker compose up --build
```

Le modèle est inclus dans l'image construite. Changer de modèle nécessite donc une nouvelle construction et le téléchargement de ce modèle. Le support GPU NVIDIA est facultatif et peut être configuré dans `docker-compose.yml` (bloc commenté).

## API

Les principaux endpoints sont :

| Méthode | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/vlsm` | Calcule un plan VLSM. |
| `POST` | `/api/lookup` | Recherche une adresse IPv4 dans le plan. |
| `POST` | `/api/ai/interpret` | Extrait des besoins en sous-réseaux d'une description (Ollama requis). |
| `POST` | `/api/ai/audit` | Demande un audit IA du plan (Ollama requis). |

En mode développement, utilisez la documentation FastAPI sur <http://localhost:8000/docs>. Avec Docker, nginx transmet les requêtes `/api` au backend interne.

## Dépannage

- **Le frontend affiche une erreur de connexion** : vérifiez que le backend tourne sur le port 8000 et que le frontend a été lancé avec `npm run dev`.
- **Les fonctions IA signalent que le service est indisponible** : vérifiez qu'Ollama est démarré et que le modèle sélectionné est installé (`ollama list`).
- **Le port est déjà utilisé** : arrêtez l'autre application qui l'utilise ou changez `APP_PORT` pour Docker. En mode développement, Vite et Uvicorn peuvent aussi être configurés pour utiliser d'autres ports.
- **La construction Docker échoue pendant le téléchargement du modèle** : vérifiez la connexion Internet et relancez `docker compose up --build`.

# Audit des Licences — Modèles & Outils Locaux (SpriteKiln + ComfyUI)

Tous les assets générés dans le cadre de la refonte graphique de **Toya Adventure's** sont produits **100 % en local** sans abonnement, sans crédits, sans API payante et sans service cloud.

## Matériel vérifié
- **GPU** : AMD Radeon RX 6700 XT (`gfx1031`, ROCm 7.14, PyTorch 2.12.0+rocm7.14.0)
- **VRAM** : 12 272 Mo (12 Go) avec DynamicVRAM actif
- **RAM système** : 32 Go (32 535 Mo)
- **OS** : Windows 11 x64

## Inventaire des composants & licences

| Composant / Fichier | Rôle dans le pipeline | Auteur / Source | Licence | Usage commercial / libre |
|---|---|---|---|---|
| **ComfyUI** (`v0.46.4`) | Moteur de graphes local (`127.0.0.1:8188`) | Comfy-Org | **GNU GPL-3.0** | Oui (outil local ; les images générées ne sont pas soumises à la GPL) |
| **ComfyUI-SpriteKiln** | Pack de 41 nœuds pixel-art, tilesets, rotations, animations et extraction de calques | `github.com/brunocpf/spritekiln` | **GNU GPL-3.0** | Oui (outil local de traitement/génération) |
| `flux-2-klein-4b.safetensors` | Modèle de diffusion principal (4 steps distilled) | Black Forest Labs (`FLUX.2-klein-4B`) | **Apache 2.0** | Oui, pleinement permissif (commercial et non-commercial, sans plafond de revenus) |
| `qwen_3_4b.safetensors` | Encodeur de texte (`CLIPLoader` type `flux2`) | Alibaba / Qwen (`Qwen3-4B`) | **Apache 2.0** | Oui, pleinement permissif |
| `flux2-vae.safetensors` | VAE FLUX.2 | Black Forest Labs | **Apache 2.0** | Oui, pleinement permissif |
| `birefnet.safetensors` | Segmentation / détourage fond transparent | Peng Zheng et al. (`BiRefNet`) | **MIT** | Oui, pleinement permissif |
| `spritekiln_klein_pixel_art.safetensors` | LoRA pixel-art officiel SpriteKiln pour FLUX.2-klein-4B | `github.com/brunocpf/spritekiln` | **Open-weight / GPL (dépôt SpriteKiln)** | Oui (local, gratuit) |

## Garanties d'originalité
- Aucun sprite ni modèle propriétaire de Zelda, Albion Online ou d'une autre licence commerciale n'est utilisé comme image de référence.
- Toutes les images de référence (y compris la fiche maître de **Toya**) sont générées localement à partir de descriptions originales conformes à la direction artistique de **Toya Adventure's**.

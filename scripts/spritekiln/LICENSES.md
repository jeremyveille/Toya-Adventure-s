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
| **ComfyUI** (`v0.47.0`) | Moteur de graphes local (`127.0.0.1:8188`) | Comfy-Org | **GNU GPL-3.0** | Oui (outil local ; les images générées ne sont pas soumises à la GPL) |
| **ComfyUI-SpriteKiln** | Pack de 41 nœuds pixel-art, tilesets, rotations, animations et extraction de calques | `github.com/brunocpf/spritekiln` | **GNU GPL-3.0** | Oui (outil local de traitement/génération) |
| `qwen_image_2.1_turbo_int8_convrot.safetensors` | Modèle de diffusion rapide (Qwen Image 2.1 Turbo Int8, 8 steps, prototypage rapide) | Alibaba / Qwen (`Comfy-Org/Qwen-Image-2.1`) | **Apache 2.0** | Oui, pleinement permissif (commercial et non-commercial, sans plafond de revenus) |
| `qwen_image_2.1_int8_convrot.safetensors` | Modèle de diffusion Haute Qualité Base non-Turbo (Qwen Image 2.1 Base Int8, 28–40 steps, CFG 2.8, profil `hq_base` 1280/1408 px) | Alibaba / Qwen (`Comfy-Org/Qwen-Image-2.1`) | **Apache 2.0** | Oui, pleinement permissif (commercial et non-commercial, sans plafond de revenus) |
| `qwen3vl_8b_int8_convrot.safetensors` | Encodeur texte/vision (`CLIPLoader` type `qwen_image` + `TextEncodeQwenImage21`) | Alibaba / Qwen (`Qwen3-VL-8B`) | **Apache 2.0** | Oui, pleinement permissif |
| `qwen_image_2.1_vae_bf16.safetensors` | VAE Qwen Image 2.1 (support RGBA / transparence alpha natif) | Alibaba / Qwen (`Comfy-Org/Qwen-Image-2.1`) | **Apache 2.0** | Oui, pleinement permissif |
| `birefnet.safetensors` | Segmentation / détourage fond transparent (optionnel) | Peng Zheng et al. (`BiRefNet`) | **MIT** | Oui, pleinement permissif |

## Garanties d'originalité
- Aucun sprite ni modèle propriétaire de Zelda, Albion Online ou d'une autre licence commerciale n'est utilisé comme image de référence.
- Toutes les images de référence (y compris la fiche maître de **Toya**) sont générées localement à partir de descriptions originales conformes à la direction artistique de **Toya Adventure's**.

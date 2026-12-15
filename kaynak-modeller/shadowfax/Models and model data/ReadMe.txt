This folder contains several versions of our Model. The subfolder "Horse_geometry" contains all the 3D bone meshes.
If the geometry is too detailed for your computer or simulator, you can use the "Horse_geometry_lowpoly" folder instead, by either changing the folder names, or changing the target folder for all the geometries in the '.osim' file.

17D50M: our "base" model, this model has 17 degrees of freedom (three per hindlimb, four per forelimb, a 2D pelvis, and 50 muscles). All other joints are weldjoints, and could potentially be turned into mobile joints.
19D50M: this model also includes mobile MTP joints (mobile toes). This adds two degrees of freedom. The model is only well-tuned for 17D50M simulations, for 19D50M we recommend at least shortening the tendon length of AETF_r and AETF_l by 0.04 meters, but there may be further tuning issues.


